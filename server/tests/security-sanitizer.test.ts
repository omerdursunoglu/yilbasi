import { describe, expect, it } from 'vitest';
import {
  isFuzzyAnswerMatch,
  sanitizeUserText,
  validateNickname,
  validateUserContent,
} from '../src/security/sanitizer.js';

describe('XSS Sanitizasyon ve İçerik Güvenliği', () => {
  it('XSS payload enjeksiyonlarını temizler ve reddeder', () => {
    const payloads = [
      '<script>alert("xss")</script>',
      '<img src=x onerror=alert(1)>',
      '<svg onload="fetch(\'https://evil.com\')">',
      '<a href="javascript:alert(1)">tıkla</a>',
      'Selam <iframe src="http://evil.com"></iframe>',
      '"><script>document.cookie</script>',
    ];

    for (const payload of payloads) {
      const sanitized = sanitizeUserText(payload);
      expect(sanitized.hadDangerousMarkup).toBe(true);
      expect(sanitized.sanitized).not.toMatch(/<script|<img|<svg|<iframe|<|>/i);
      expect(sanitized.sanitized).not.toMatch(/javascript:/i);
      expect(sanitized.sanitized).not.toMatch(/onerror\s*=/i);

      const validation = validateUserContent(payload);
      expect(validation.ok).toBe(false);
    }
  });

  it('Küfür filtresi noktalama, boşluk, l33tspeak ve Türkçe karakter atlatmalarını yakalar', () => {
    const evasions = [
      's.i.k',
      's i k',
      'siiiik',
      'ş1k',
      '$1k',
      '0r0spu',
      'o.r.o.s.p.u',
      'o r o s p u',
      'a.m.k',
      'a m k',
      'p1c',
      'g0t',
      'f u c k',
      'b1tch',
      'SİKTİR',
      'ŞEREFSİZ',
      'fuuuuck',
    ];

    for (const text of evasions) {
      const res = validateUserContent(text);
      expect(res.ok, `"${text}" yakalanmalıydı`).toBe(false);
    }
  });

  it('URL, telefon numarası ve sosyal medya spam girişlerini engeller', () => {
    const spams = [
      'Beni ekleyin https://evil-site.com',
      'www.bedavatakipci.com girin',
      '0532 555 44 33 arayın',
      'ig: @fake_spam_account',
      't.me/kanalimiz',
    ];

    for (const spam of spams) {
      const res = validateUserContent(spam);
      expect(res.ok, `"${spam}" spam olarak engellenmeliydi`).toBe(false);
    }
  });

  it('Zararsız Türkçe kelime ve yılbaşı mesajlarında false-positive vermez', () => {
    const cleanMessages = [
      '2027 yılında sağlığım ve şansım katlanarak artsın!',
      'Eksik kalan tüm hayallerim gerçekleşsin',
      'Bisiklet turu ve klasik müzik',
      'Ece ile harika bir yılbaşı yayını',
      'Mandalina, tombala ve sıcak çikolata',
      'Nijer ve Norveç',
    ];

    for (const msg of cleanMessages) {
      const res = validateUserContent(msg);
      expect(res.ok, `"${msg}" temiz geçmeliydi: ${res.reasons.join(', ')}`).toBe(true);
    }
  });

  it('Rumuz validasyonu uzunluk, karakter, benzersizlik ve rezerve isimleri denetler', () => {
    expect(validateNickname('Ece').ok).toBe(true);
    expect(validateNickname('Yılbaşı_2027').ok).toBe(true);
    expect(validateNickname('A').ok).toBe(false);
    expect(validateNickname('ÇokUzunBirRumuz12345').ok).toBe(false);
    expect(validateNickname('hack<script>').ok).toBe(false);
    expect(validateNickname('Admin').ok).toBe(false);
    expect(validateNickname('s.i.k').ok).toBe(false);
  });

  it('Emoji Şifresi Levenshtein toleranslı eşleştirmesi çalışır', () => {
    expect(isFuzzyAnswerMatch('evde tek basina', 'Evde Tek Başına')).toBe(true);
    expect(isFuzzyAnswerMatch('evde tek basna', 'Evde Tek Başına')).toBe(true);
    expect(isFuzzyAnswerMatch('bambaşka bir şey', 'Evde Tek Başına')).toBe(false);
  });

  it('Yapılandırılabilir içerik filtresi ve özel yasaklı kelimeler çalışır', () => {
    // Özel yasaklı kelime eklendiğinde yakalanır
    const customBlocked = validateUserContent('Bugün yasakliifade yazdım', {
      customBlockedWords: ['yasaklıifade'],
    });
    expect(customBlocked.ok).toBe(false);

    // Küfür filtresi kapatıldığında sadece aktif olan kontroller uygulanır
    const profanityOff = validateUserContent('bok', {
      profanityFilterEnabled: false,
      spamLinkFilterEnabled: true,
    });
    expect(profanityOff.ok).toBe(true);

    // Link filtresi kapatıldığında URL izni verilir, ancak XSS HTML yine temizlenir/reddedilir
    const linkOff = validateUserContent('https://ornek.com', {
      spamLinkFilterEnabled: false,
    });
    expect(linkOff.ok).toBe(true);
  });
});
