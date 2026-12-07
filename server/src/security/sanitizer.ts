import {
  EXACT_PROFANITY_TOKENS,
  RESERVED_NICKNAMES,
  SUBSTRING_SEVERE_ROOTS,
  URL_AND_SPAM_PATTERNS,
} from './blockedWords.js';

const HOMOGLYPH_MAP: Record<string, string> = {
  '\u0430': 'a', // Cyrillic а
  '\u0410': 'a',
  '\u0435': 'e', // Cyrillic е
  '\u0415': 'e',
  '\u043e': 'o', // Cyrillic о
  '\u041e': 'o',
  '\u0440': 'p', // Cyrillic р
  '\u0420': 'p',
  '\u0441': 'c', // Cyrillic с
  '\u0421': 'c',
  '\u0445': 'x', // Cyrillic х
  '\u0425': 'x',
  '\u0456': 'i', // Cyrillic і
  '\u0406': 'i',
  '\u0443': 'y', // Cyrillic у
  '\u0423': 'y',
  '\u043a': 'k', // Cyrillic к
  '\u041a': 'k',
  '\u043c': 'm', // Cyrillic м
  '\u041c': 'm',
  '\u0442': 't', // Cyrillic т
  '\u0422': 't',
  '\u043d': 'h', // Cyrillic н
  '\u041d': 'h',
  '\u0432': 'b', // Cyrillic в
  '\u0412': 'b',
};

const TURKISH_CHAR_MAP: Record<string, string> = {
  İ: 'i',
  I: 'i',
  ı: 'i',
  Ş: 's',
  ş: 's',
  Ğ: 'g',
  ğ: 'g',
  Ü: 'u',
  ü: 'u',
  Ö: 'o',
  ö: 'o',
  Ç: 'c',
  ç: 'c',
};

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '|': 'i',
  '3': 'e',
  '4': 'a',
  '@': 'a',
  $: 's',
  '5': 's',
  '7': 't',
  '+': 't',
  '8': 'b',
  '9': 'g',
  '6': 'g',
};

function collapseRepeats(str: string): string {
  return str.replace(/(.)\1+/gu, '$1');
}

function mapTurkishAndHomoglyphs(input: string): string {
  let out = '';
  for (const ch of input) {
    if (HOMOGLYPH_MAP[ch]) {
      out += HOMOGLYPH_MAP[ch];
    } else if (TURKISH_CHAR_MAP[ch]) {
      out += TURKISH_CHAR_MAP[ch];
    } else {
      out += ch;
    }
  }
  return out
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

function applyLeetMap(input: string): string {
  let out = '';
  for (const ch of input) {
    out += LEET_MAP[ch] ?? ch;
  }
  return out;
}

const NORMALIZED_EXACT_SET = new Set<string>(
  EXACT_PROFANITY_TOKENS.map((w) => collapseRepeats(applyLeetMap(mapTurkishAndHomoglyphs(w))).replace(/[^a-z0-9]/g, ''))
);

const NORMALIZED_SUBSTRING_ROOTS = SUBSTRING_SEVERE_ROOTS.map((w) =>
  collapseRepeats(applyLeetMap(mapTurkishAndHomoglyphs(w))).replace(/[^a-z0-9]/g, '')
).filter((w) => w.length >= 4);

export interface SanitizedTextResult {
  sanitized: string;
  hadDangerousMarkup: boolean;
}

/**
 * HTML, script etiketleri, tehlikeli protokoller, sıfır genişlikli / yön değiştirme karakterleri
 * ve fazla boşlukları temizler. XSS'e sıfır tolerans sağlar.
 */
export function sanitizeUserText(raw: string, maxLength = 160): SanitizedTextResult {
  const original = String(raw ?? '').normalize('NFKC');

  const hadDangerousMarkup =
    /<\s*\/?\s*[a-z!][^>]*>/i.test(original) ||
    /javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i.test(original) ||
    /\bon(?:error|load|click|mouseover|focus|input|submit)\s*=/i.test(original);

  let cleaned = original
    // Script ve style bloklarını içeriğiyle birlikte sil
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
    // Tüm HTML/XML etiketlerini sil
    .replace(/<[^>]*>/g, ' ')
    // Kalan tekil < veya > karakterlerini temizle
    .replace(/[<>]/g, '')
    // Tehlikeli URI ve inline event kalıplarını sil
    .replace(/(?:javascript|vbscript|data)\s*:/gi, '')
    .replace(/\bon(?:error|load|click|mouseover|focus|input|submit)\s*=/gi, '')
    // Görünmez kontrol karakterleri ve bidi override (RTL spoofing) karakterlerini sil
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).trim();
  }

  return {
    sanitized: cleaned,
    hadDangerousMarkup,
  };
}

export interface ContentFilterResult {
  ok: boolean;
  sanitized: string;
  reasons: string[];
}

export interface ContentValidationOptions {
  minLength?: number;
  maxLength?: number;
  rejectMarkup?: boolean;
  profanityFilterEnabled?: boolean;
  spamLinkFilterEnabled?: boolean;
  customBlockedWords?: readonly string[];
}

function normalizeWordForFilter(word: string): string {
  return collapseRepeats(applyLeetMap(mapTurkishAndHomoglyphs(word))).replace(/[^a-z0-9]/g, '');
}

/**
 * Küfür, argo, özel yasaklı kelimeler, URL/telefon/sosyal medya spam ve XSS güvenlik denetimi yapar.
 */
export function validateUserContent(
  raw: string,
  options: ContentValidationOptions = {}
): ContentFilterResult {
  const minLength = options.minLength ?? 1;
  const maxLength = options.maxLength ?? 160;
  const rejectMarkup = options.rejectMarkup ?? true;
  const profanityFilterEnabled = options.profanityFilterEnabled ?? true;
  const spamLinkFilterEnabled = options.spamLinkFilterEnabled ?? true;
  const customBlockedWords = options.customBlockedWords ?? [];

  const { sanitized, hadDangerousMarkup } = sanitizeUserText(raw, maxLength);
  const reasons: string[] = [];

  if (rejectMarkup && hadDangerousMarkup) {
    reasons.push('Güvenlik nedeniyle HTML veya script içeriği kullanılamaz.');
  }

  if (sanitized.length < minLength) {
    reasons.push(`Metin en az ${minLength} karakter olmalıdır.`);
  }

  // URL, telefon numarası ve sosyal medya spam kontrolü
  if (spamLinkFilterEnabled) {
    for (const pattern of URL_AND_SPAM_PATTERNS) {
      if (pattern.test(sanitized)) {
        reasons.push('Link, telefon numarası veya sosyal medya yönlendirmesi yasaktır.');
        break;
      }
    }
  }

  const needsWordCheck = profanityFilterEnabled || customBlockedWords.length > 0;
  if (needsWordCheck) {
    // Normalizasyon boru hattı: Türkçe harf -> homoglyph -> l33tspeak
    const folded = mapTurkishAndHomoglyphs(sanitized);

    // 1) Token bazlı analiz (s.i.k -> sik, f*ck -> fck, ş1k -> sik)
    const wordParts = folded
      .split(/\s+/)
      .map((part) => collapseRepeats(applyLeetMap(part.replace(/[^a-z0-9@$!|+]/g, ''))))
      .map((part) => part.replace(/[^a-z0-9]/g, ''))
      .filter((part) => part.length > 0);

    // 2) Tek harf aralarına boşluk konmuş kaçınma kalıplarını birleştir: "s i k" -> "sik", "a m k" -> "amk"
    const rawTokens = folded
      .split(/\s+/)
      .map((t) => applyLeetMap(t).replace(/[^a-z0-9]/g, ''))
      .filter((t) => t.length > 0);

    const mergedSingleLetterTokens: string[] = [];
    let singleRun = '';
    for (const tok of rawTokens) {
      if (tok.length === 1) {
        singleRun += tok;
      } else {
        if (singleRun.length >= 2) {
          mergedSingleLetterTokens.push(collapseRepeats(singleRun));
        }
        singleRun = '';
        mergedSingleLetterTokens.push(collapseRepeats(tok));
      }
    }
    if (singleRun.length >= 2) {
      mergedSingleLetterTokens.push(collapseRepeats(singleRun));
    }

    const allCandidateTokens = new Set<string>([...wordParts, ...mergedSingleLetterTokens]);
    const compacted = collapseRepeats(applyLeetMap(folded).replace(/[^a-z0-9]/g, ''));

    let profanityDetected = false;
    if (profanityFilterEnabled) {
      for (const token of allCandidateTokens) {
        if (NORMALIZED_EXACT_SET.has(token)) {
          profanityDetected = true;
          break;
        }
      }

      // 3) Boşluk/noktalama tamamen kaldırılmış birleşik dize içinde ağır kök araması
      if (!profanityDetected) {
        for (const root of NORMALIZED_SUBSTRING_ROOTS) {
          if (compacted.includes(root)) {
            profanityDetected = true;
            break;
          }
        }
      }
    }

    // 4) Moderatörün eklediği özel yasaklı kelimeler
    let customWordDetected = false;
    if (!profanityDetected && customBlockedWords.length > 0) {
      for (const rawWord of customBlockedWords) {
        const normalized = normalizeWordForFilter(rawWord);
        if (!normalized) continue;
        if (allCandidateTokens.has(normalized) || (normalized.length >= 3 && compacted.includes(normalized))) {
          customWordDetected = true;
          break;
        }
      }
    }

    if (profanityDetected || customWordDetected) {
      reasons.push('Yayın kurallarına aykırı veya uygunsuz ifade algılandı.');
    }
  }

  return {
    ok: reasons.length === 0,
    sanitized,
    reasons,
  };
}

const NICKNAME_REGEX = /^[\p{L}\p{N}_ ]+$/u;

export function validateNickname(
  raw: string,
  options: {
    allowReservedForMod?: boolean;
    profanityFilterEnabled?: boolean;
    spamLinkFilterEnabled?: boolean;
    rejectMarkup?: boolean;
    customBlockedWords?: readonly string[];
  } = {}
): ContentFilterResult {
  const { sanitized, hadDangerousMarkup } = sanitizeUserText(raw, 24);
  const reasons: string[] = [];

  if ((options.rejectMarkup ?? true) && hadDangerousMarkup) {
    reasons.push('Rumuzda HTML veya özel kod kullanılamaz.');
  }

  if (sanitized.length < 2 || sanitized.length > 16) {
    reasons.push('Rumuz 2 ile 16 karakter arasında olmalıdır.');
  }

  if (sanitized.length > 0 && !NICKNAME_REGEX.test(sanitized)) {
    reasons.push('Rumuz sadece harf, rakam, alt çizgi ve boşluk içerebilir.');
  }

  const contentCheck = validateUserContent(sanitized, {
    minLength: 2,
    maxLength: 16,
    rejectMarkup: options.rejectMarkup ?? true,
    profanityFilterEnabled: options.profanityFilterEnabled ?? true,
    spamLinkFilterEnabled: options.spamLinkFilterEnabled ?? true,
    customBlockedWords: options.customBlockedWords ?? [],
  });
  for (const r of contentCheck.reasons) {
    if (!reasons.includes(r)) {
      reasons.push(r);
    }
  }

  if (!options.allowReservedForMod) {
    const lowered = mapTurkishAndHomoglyphs(sanitized).replace(/[^a-z0-9]/g, '');
    if (RESERVED_NICKNAMES.some((res) => mapTurkishAndHomoglyphs(res) === lowered)) {
      reasons.push('Bu rumuz sistem tarafından ayrılmıştır.');
    }
  }

  return {
    ok: reasons.length === 0,
    sanitized,
    reasons,
  };
}

/**
 * Ortak Zihin ve Emoji Şifresi kıyaslaması için Türkçe-duyarlı metin normalizasyonu.
 */
export function normalizeForComparison(text: string): string {
  return mapTurkishAndHomoglyphs(sanitizeUserText(text, 120).sanitized)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j]!;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(
        (dp[j] ?? 0) + 1,
        (dp[j - 1] ?? 0) + 1,
        prev + cost
      );
      prev = temp;
    }
  }

  return dp[n] ?? Math.max(m, n);
}

/**
 * Emoji Şifresi tahminlerini toleranslı eşleştirir (yazım hatasına Levenshtein toleransı).
 */
export function isFuzzyAnswerMatch(
  guessRaw: string,
  targetTitle: string,
  aliases: readonly string[] = []
): boolean {
  const guess = normalizeForComparison(guessRaw);
  if (guess.length < 2) return false;

  const candidates = [targetTitle, ...aliases].map((c) => normalizeForComparison(c)).filter(Boolean);

  for (const candidate of candidates) {
    if (guess === candidate) return true;

    const maxDist = candidate.length <= 4 ? 0 : candidate.length <= 8 ? 1 : candidate.length <= 15 ? 2 : 3;
    if (maxDist > 0 && levenshteinDistance(guess, candidate) <= maxDist) {
      return true;
    }
  }

  return false;
}
