import { randomUUID } from 'node:crypto';
import {
  adjacent,
  lit,
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type ArcadeBoard,
  type ArcadeId,
  type ArcadePublicState,
  type ArcadeSettings,
} from '@yilbasi/shared';
import { shuffleArray as mix } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

const words = [
  'KULİS|Sahneye çıkmadan önce son durak',
  'NAKARAT|Şarkının hep bir ağızdan söylenen bölümü',
  'YANKI|Sesinin sana geri dönmesi',
  'KONFETİ|Kutlamadan sonra yerden toplanır',
  'FİLTRE|Kamerada tek tuşla kedi olursun',
  'SÜRPRİZ|Beklenmedik bir hediye',
  'PİL|Telefonun yüzde biri korkutur',
  'ALKIŞ|İki elinle verdiğin beğeni',
  'SAHNE|Spotların çevrildiği yer',
  'GECE|Gündüzün öteki yarısı',
  'EKSEN|Dünya kendi etrafında dönerken bu hayali çizgiyi izler',
  'PUSULA|Kuzeyi gösterir',
  'DÜET|İki kişinin söylediği şarkı',
  'VİRAL|Bir gecede herkesin ekranına düşen',
  'KOSTÜM|Rolüne girerken giyersin',
  'KURGU|Çekimden sonra görüntüleri kesip birleştirme',
  'BİLET|Konser kapısında okutursun',
  'MİKROFON|Sesini kalabalığa ulaştırır',
  'KAMERA|Kayıtta kırmızı ışığı yanar',
  'DAVUL|Tokmakla çalınır',
  'YILDIZ|Hem gökte hem sahnede parlar',
  'PROVA|Gösteriden önceki deneme',
  'KORO|Birlikte şarkı söyleyen topluluk',
  'KULAKLIK|Müziği yalnız sen duyarsın',
];
const polls = [
  'Birini sonsuza kadar seç|Konser|Festival',
  'Hangisi daha fena?|Görüldü yemek|Yanlış kişiye DM',
  'Yayına kim bassın?|Eski sevgili|Annen',
  'Bir güç seç|Zihin okuma|Işınlanma',
  'Sahne senin|Dans et|Şarkı söyle',
  'Gece üçte|Tost|Çorba',
  'Bir daha asla|Sosyal medya|Tatlı',
  'Bedava bilet|En ön sıra|Kulis turu',
  'Hangisi silinsin?|Arama geçmişi|Eski fotoğraflar',
  'Yeni yılda|Dünya turu|Hayalindeki ev',
  'Tek tuşla|10 yıl ileri|5 yıl geri',
  'Bir günlüğüne|Görünmez ol|Zamanı durdur',
  'Kim seçsin?|Chat|Yayıncı',
  'Son dilim|Pizza|Pasta',
  'Tatilde|Karlı dağ|Sakin koy',
];
const pairs = ['🌕🌖', '😶😐', '🍊🍑', '🙃🙂', '🐱😸', '💿📀', '🌲🎄', '⚽🏐', '😅😂', '🍋🍐'];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const sample = (n: number, k: number) => mix(range(n)).slice(0, k);
type Puzzle = { board: ArcadeBoard; solution: number[] };
export function puzzle(id: ArcadeId, r: number, seed: number): Puzzle {
  function make(
    prompt: string,
    tiles: string[],
    columns: number,
    solution: number[],
    count = solution.length,
    target?: number,
  ) {
    return { board: { prompt, tiles, columns, count, target }, solution };
  }
  switch (id) {
    case 'pulse':
      return make('Işıkları aynı sırayla yak', range(9).map(String), 3, sample(9, Math.min(3 + r, 8)));
    case 'poll': {
      const [q, ...tiles] = polls[seed]!.split('|');
      return make(q!, tiles, 2, [], 2);
    }
    case 'bid':
      return make(
        'En yüksek benzersiz sayı kimde?',
        range(9).map((i) => String(i + 1)),
        3,
        [],
        1,
      );
    case 'word': {
      const [word, hint] = words[seed]!.split('|');
      const solution = sample(word!.length, word!.length);
      if (solution.map((_, i) => word![solution.indexOf(i)]).join('') === word)
        solution.push(solution.shift()!);
      return make(
        hint!,
        solution.map((_, i) => word![solution.indexOf(i)]!),
        Math.ceil(word!.length / 2),
        solution,
      );
    }
    case 'sum': {
      const values = sample(24, 9).map((v) => v + 1);
      const solution = sample(9, 3);
      const goal = solution.reduce((s, i) => s + values[i]!, 0);
      return make('Üç taşla ' + goal + ' yap', values.map(String), 3, solution, 3, goal);
    }
    case 'odd': {
      const [a, b] = Array.from(pairs[seed]!);
      const width = r < 2 ? 5 : 6;
      const solution = sample(width ** 2, 3);
      return make(
        'Üç kaçağı yakala',
        range(width ** 2).map((i) => (solution.includes(i) ? b! : a!)),
        width,
        solution,
      );
    }
    case 'lights': {
      const solution = sample(9, Math.min(2 + r, 6));
      const off = range(9).map(() => '0');
      return make(
        'Bütün ışıkları söndür',
        off.map((_, i) => (lit(off, solution, i) ? '1' : '0')),
        3,
        solution,
      );
    }
    case 'sort': {
      const values = sample(30, r < 2 ? 4 : 6).map((i) => i + 3);
      const tiles = values.map((v) => {
        const b = 1 + Math.floor(Math.random() * 10);
        return Math.random() < 0.5 ? v + b + ' − ' + b : v - b + ' + ' + b;
      });
      return make(
        r % 2 ? 'Büyükten küçüğe ↓' : 'Küçükten büyüğe ↑',
        tiles,
        2,
        range(values.length).sort((a, b) => (r % 2 ? -1 : 1) * (values[a]! - values[b]!)),
      );
    }
    case 'maze': {
      const path = [0];
      function walk(i: number): boolean {
        if (i === 24) return path.length >= 11;
        if (path.length >= 17) return false;
        for (const next of mix([i + 1, i - 1, i + 5, i - 5])) {
          if (next < 0 || next >= 25 || !adjacent(i, next, 5) || path.includes(next)) continue;
          path.push(next);
          if (walk(next)) return true;
          path.pop();
        }
        return false;
      }
      walk(0);
      const star = path[Math.floor(path.length / 2)];
      return make(
        'Yıldızı al, bayrağa git',
        range(25).map((i) =>
          i === 0
            ? '●'
            : i === star
              ? '★'
              : i === 24
                ? '⚑'
                : !path.includes(i) && Math.random() < 0.75
                  ? '#'
                  : '',
        ),
        5,
        path.slice(1),
      );
    }
  }
}
export interface ArcadeState extends Puzzle {
  gameId: ArcadeId;
  settings: ArcadeSettings;
  roundId: string;
  roundNumber: number;
  phase: ArcadePublicState['phase'];
  startedAt: number;
  endsAt: number | null;
  deck: number[];
  votes: Record<string, number[]>;
  scores: Record<string, number>;
  participants: string[];
  counts: number[];
  answer: string;
  stars: string[];
}
function round(
  id: ArcadeId,
  settings: ArcadeSettings,
  deck: number[],
  r: number,
  now: number,
  participants: string[],
): ArcadeState {
  const p = puzzle(id, r, deck[r]!);
  return {
    ...p,
    gameId: id,
    settings,
    roundNumber: r + 1,
    roundId: randomUUID(),
    deck,
    participants,
    votes: {},
    scores: {},
    counts: [],
    answer: '',
    stars: [],
    startedAt: now,
    phase: id === 'pulse' ? 'preview' : 'question',
    endsAt:
      id === 'pulse'
        ? now + 1500 + 750 * p.solution.length
        : computeEndsAt(now, settings.questionDurationSec),
  };
}
function valid(s: ArcadeState, p: number[]) {
  const { tiles, count } = s.board;
  if (s.gameId === 'poll') return p.length === 2 && p[0]! <= 1 && p[1]! <= 100;
  if (p.some((i) => i >= tiles.length) || new Set(p).size !== p.length) return false;
  if (s.gameId === 'maze')
    return (
      p.every((i, k) => i !== 0 && tiles[i] !== '#' && adjacent(i, p[k - 1] ?? 0, 5)) &&
      p.at(-1) === 24 &&
      p.includes(tiles.indexOf('★'))
    );
  return s.gameId === 'lights' ? p.length > 0 : p.length === count;
}
function score(s: ArcadeState, p: number[]) {
  const { tiles, target } = s.board;
  const sol = s.solution;
  switch (s.gameId) {
    case 'poll': {
      const others = Object.keys(s.votes).length - 1;
      if (!others) return 0;
      const percent = Math.round((100 * (s.counts[0]! - Number(p[0] === 0))) / others);
      return Math.max(0, 100 - 2 * Math.abs(percent - p[1]!));
    }
    case 'bid':
      return Object.keys(s.votes).length < 2
        ? 0
        : s.counts[p[0]!] !== 1
          ? 0
          : p[0] === sol[0]
            ? 100
            : 5 * (p[0]! + 1);
    case 'lights':
      return tiles.every((_, i) => !lit(tiles, p, i)) ? 100 : 0;
    case 'sum':
      return Math.max(0, 100 - 15 * Math.abs(p.reduce((a, i) => a + Number(tiles[i]), 0) - target!));
    case 'maze':
      return 100;
    case 'word':
      return p.every((i, k) => tiles[i] === tiles[sol[k]!]) ? 100 : 0;
    case 'odd':
      return Math.round((100 * p.filter((i) => sol.includes(i)).length) / 3);
    default:
      return Math.round((100 * p.filter((i, k) => i === sol[k]).length) / p.length);
  }
}
function advance(ctx: GameRuntimeContext, s: ArcadeState) {
  const {
    settings,
    gameId,
    board: { tiles },
  } = s;
  if (s.phase === 'finished') return false;
  if (s.phase === 'preview') {
    s.phase = 'question';
    s.startedAt = ctx.now;
    s.endsAt = computeEndsAt(ctx.now, settings.questionDurationSec);
  } else if (s.phase === 'question') {
    s.phase = 'reveal';
    s.startedAt = ctx.now;
    s.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);
    const entries = Object.entries(s.votes);
    if (gameId === 'bid' || gameId === 'poll') {
      s.counts = tiles.map((_, i) => entries.filter(([, p]) => p[0] === i).length);
      if (gameId === 'bid') {
        const i = entries.length < 2 ? -1 : s.counts.lastIndexOf(1);
        s.solution = i < 0 ? [] : [i];
        s.answer =
          entries.length < 2
            ? 'En az iki seçim gerekli'
            : i < 0
              ? 'Benzersiz seçim yok'
              : 'Kazanan sayı · ' + tiles[i];
      } else
        s.answer =
          entries.length < 2
            ? 'Tahmin için en az iki oy gerekli'
            : tiles.join('  /  ') + ' • ' + s.counts.join(' – ');
    } else
      s.answer =
        gameId === 'word'
          ? s.solution.map((i) => tiles[i]).join('')
          : gameId === 'sum'
            ? s.solution.map((i) => tiles[i]).join(' + ') + ' = ' + s.board.target
            : gameId === 'sort'
              ? s.solution.map((i) => tiles[i]).join(' → ')
              : gameId === 'lights'
                ? 'Çözüm için işaretli karelere bas'
                : gameId === 'maze'
                  ? 'Örnek rota'
                  : gameId === 'odd'
                    ? 'Kaçaklar burada'
                    : 'Doğru sıra';
    for (const [id, p] of entries) {
      const pts = score(s, p);
      s.scores[id] = pts;
      ctx.awardPoints(id, pts, true);
      if (pts === 100) s.stars.push(ctx.getPlayerNickname(id));
    }
    ctx.onRoundFinished('arcade-reveal', Object.keys(s.votes));
  } else if (s.roundNumber >= settings.rounds) {
    s.phase = 'finished';
    ctx.onGameFinished(s.participants);
  } else Object.assign(s, round(gameId, settings, s.deck, s.roundNumber, ctx.now, s.participants));
  return true;
}
export function arcadeModule(id: ArcadeId): GameModule<ArcadeState> {
  return {
    id,
    meta: GAME_CATALOG[id],
    createInitialState(ctx, opts) {
      const settings =
        opts?.settings && 'rounds' in opts.settings ? opts.settings : DEFAULT_GAME_SETTINGS[id];
      return round(
        id,
        settings,
        mix(range(id === 'poll' ? polls.length : id === 'word' ? words.length : 10)),
        0,
        ctx.now,
        [],
      );
    },
    handlePlayerAction(ctx, s, p, a) {
      if (
        a.kind !== 'arcade:lock' ||
        a.roundId !== s.roundId ||
        s.phase !== 'question' ||
        s.votes[p] ||
        (s.endsAt !== null && ctx.now >= s.endsAt) ||
        !valid(s, a.picks)
      )
        return { accepted: false, silent: true };
      s.votes[p] = a.picks;
      if (!s.participants.includes(p)) s.participants.push(p);
      ctx.markPlayerAction(p);
      return { accepted: true };
    },
    onTick(ctx, s) {
      if (
        (s.endsAt !== null && ctx.now >= s.endsAt) ||
        (s.phase === 'question' &&
          s.settings.autoAdvanceOnAllDone &&
          ctx.activePlayers.length &&
          ctx.activePlayers.every((p) => s.votes[p.id]))
      )
        return advance(ctx, s);
      return false;
    },
    advanceNextStep: advance,
    adjustTimersForPause: adjustSimplePhaseTimers,
    adjustActiveTimer(s, now, o) {
      if (s.phase === 'preview') return false;
      const res = applyTimerAdjustment(s.endsAt, now, o);
      s.endsAt = res.nextEndsAt;
      return res.changed;
    },
    updateSettings(s, v) {
      if ('rounds' in v) s.settings = { ...v, rounds: s.settings.rounds };
    },
    wipeUserTexts() {},
    handleModAction() {
      return { accepted: false };
    },
    getPublicState(s, p) {
      const { roundNumber, phase, roundId, startedAt, endsAt } = s;
      return {
        ...s.board,
        gameId: id,
        roundNumber,
        totalRounds: s.settings.rounds,
        phase,
        roundId,
        startedAt,
        endsAt,
        submittedPlayerIds: Object.keys(s.votes),
        mine: p ? (s.votes[p] ?? null) : null,
        preview: phase === 'preview' ? s.solution : undefined,
        result:
          phase === 'reveal'
            ? {
                points: p ? (s.scores[p] ?? 0) : 0,
                answer: s.answer,
                stars: s.stars,
                counts: s.counts,
                solution: s.solution,
              }
            : undefined,
      };
    },
  };
}
