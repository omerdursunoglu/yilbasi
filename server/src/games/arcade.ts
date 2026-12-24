import { randomUUID } from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  matches,
  cardName,
  categories,
  type ArcadeId,
  type ArcadeSettings,
  type ArcadePublicState,
  type Entry,
  type Role,
  type Stage,
} from '@yilbasi/shared';
import { shuffleArray as mix } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext as Context,
} from './GameModule.js';

type Table<T> = Record<string, T>;
export interface ArcadeState {
  gameId: ArcadeId;
  settings: ArcadeSettings;
  roundId: string;
  roundNumber: number;
  phase: ArcadePublicState['phase'];
  stage: Stage;
  startedAt: number;
  endsAt: number | null;
  ids: string[];
  names: Table<string>;
  scores: Table<number>;
  log: string[];
  hands: Table<number[]>;
  deck: number[];
  piles: number[];
  cardCue?: ArcadePublicState['cardCue'];
  turn: string;
  drawn: number[];
  lines: number;
  moves: number;
  letters: string[];
  answers: Table<string[]>;
  entries: Entry[];
  ballots: Table<Table<string>>;
  roles: Table<Role>;
  alive: string[];
  choices: Table<string>;
  clues: Table<string>;
  day: number;
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const upper = (v: string) => v.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleUpperCase('tr');
const letter = (s: ArcadeState) => s.letters[s.roundNumber - 1]!;
function stage(c: Context, s: ArcadeState, next: Stage, seconds = s.settings.questionDurationSec) {
  s.stage = next;
  s.roundId = randomUUID();
  s.startedAt = c.now;
  s.endsAt = computeEndsAt(c.now, seconds);
  s.choices = {};
}
function ticket() {
  const order = mix(range(9));
  const rows = [0, 1, 2].map((i) => {
    const required = order.slice(i * 3, i * 3 + 3);
    return required.concat(mix(order.filter((x) => !required.includes(x))).slice(0, 2));
  });
  const columns = range(9).map((i) =>
    mix(range(i === 0 ? 9 : i === 8 ? 11 : 10).map((x) => x + Math.max(1, i * 10)))
      .slice(0, 3)
      .sort((a, b) => a - b),
  );
  return rows.flatMap((row) => range(9).map((i) => (row.includes(i) ? columns[i]!.shift()! : 0)));
}
function start(
  c: Context,
  gameId: ArcadeId,
  settings: ArcadeSettings,
  roundNumber = 1,
  letters = mix(Array.from('ABCÇDEFGHİKLMNOPRSTUYZ')),
) {
  const ids = mix(c.activePlayers.map((p) => p.id));
  const s: ArcadeState = {
    gameId,
    settings,
    roundNumber,
    letters,
    ids,
    names: Object.fromEntries(c.activePlayers.map((p) => [p.id, p.nickname])),
    phase: 'question',
    stage: 'yaz',
    startedAt: c.now,
    endsAt: null,
    roundId: '',
    scores: {},
    log: [],
    hands: {},
    deck: [],
    piles: [],
    turn: ids[0]!,
    drawn: [],
    lines: 0,
    moves: 0,
    answers: {},
    entries: [],
    ballots: {},
    roles: {},
    alive: [...ids],
    choices: {},
    clues: {},
    day: 1,
  };
  if (gameId === 'onu') {
    s.deck = mix(range(Math.ceil((ids.length * 9 + 20) / 40) * 40).map((i) => i % 40));
    s.piles = s.deck.splice(0, 1);
    s.cardCue = 'shuffle';
    for (const id of ids) s.hands[id] = s.deck.splice(0, 6);
    stage(c, s, 'hamle');
  } else if (gameId === 'tombala') {
    s.deck = mix(range(90).map((i) => i + 1));
    for (const id of ids) s.hands[id] = ticket();
    stage(c, s, 'çekiliş');
  } else if (gameId === 'vampir') {
    const vampires = Math.max(1, Math.floor(ids.length / 4));
    ids.forEach(
      (p, i) =>
        (s.roles[p] =
          i < vampires ? 'Vampir' : i === vampires ? 'Şifacı' : i === vampires + 1 ? 'Kâhin' : 'Köylü'),
    );
    // Keep the public seating order independent of role assignment.
    s.ids = c.activePlayers.map((p) => p.id);
    s.alive = [...s.ids];
    s.turn = '';
    stage(c, s, 'gece');
  } else stage(c, s, 'yaz');
  return s;
}
function finish(c: Context, s: ArcadeState, message: string) {
  s.log.unshift(message);
  s.phase = 'reveal';
  stage(c, s, 'sonuç', s.settings.revealDurationSec);
  for (const id of s.ids) c.awardPoints(id, s.scores[id] ?? 0);
  c.onRoundFinished('party-result', s.ids);
}
function play(c: Context, s: ArcadeState, card?: number) {
  const p = s.turn,
    hand = s.hands[p]!;
  if (card !== undefined) {
    const old = s.piles[0]!;
    s.cardCue = 'play';
    hand.splice(hand.indexOf(card), 1);
    s.piles[0] = card;
    s.deck.unshift(old);
    s.log.unshift(s.names[p] + ' oynadı · ' + cardName(card));
  } else {
    if (!s.deck.length) s.deck = mix(range(40));
    hand.push(s.deck.pop()!);
    s.cardCue = 'draw';
    s.log.unshift(s.names[p] + ' kart çekti.');
  }
  s.moves++;
  if (!hand.length || s.moves >= s.ids.length * 30) {
    const min = Math.min(...s.ids.map((id) => s.hands[id]!.length));
    const winners = s.ids.filter((id) => s.hands[id]!.length === min);
    for (const id of winners) s.scores[id] = 100;
    finish(c, s, 'Kazanan · ' + winners.map((id) => s.names[id]).join(', '));
    return;
  }
  s.turn = s.ids[(s.ids.indexOf(p) + 1) % s.ids.length]!;
  stage(c, s, 'hamle');
}
function draw(c: Context, s: ArcadeState) {
  s.drawn.unshift(s.deck.pop()!);
  const rows = (p: string) =>
    range(3).filter((r) => s.hands[p]!.slice(9 * r, 9 * r + 9).every((x) => !x || s.drawn.includes(x)))
      .length;
  const winners = s.ids.filter((p) => rows(p) > s.lines);
  if (!winners.length) return stage(c, s, 'çekiliş');
  const n = ++s.lines;
  for (const p of winners) s.scores[p] = n === 3 ? 100 : (s.scores[p] ?? 0) + 20;
  const msg =
    (n === 3 ? 'Tombala!' : n + '. çinko') + ' · ' + winners.map((p) => s.names[p]).join(', ');
  if (n === 3) finish(c, s, msg);
  else {
    s.log.unshift(msg);
    stage(c, s, 'çekiliş');
  }
}
function scoreWords(c: Context, s: ArcadeState) {
  const counts = new Map<string, number>();
  const key = (e: Entry) => e.category + upper(e.text);
  for (const e of s.entries) if (e.yes >= e.no) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1);
  for (const e of s.entries) {
    e.points = e.no > e.yes ? 0 : counts.get(key(e)) === 1 ? 20 : 10;
    s.scores[e.owner] = (s.scores[e.owner] ?? 0) + e.points;
  }
  finish(c, s, letter(s) + ' harfi · Puanlar hesaplandı');
}
function targets(s: ArcadeState, p: string) {
  if (s.phase !== 'question' || !s.alive.includes(p) || !s.roles[p]) return [];
  if (s.stage === 'gündüz') return s.alive.filter((x) => x !== p);
  switch (s.roles[p]) {
    case 'Vampir':
      return s.alive.filter((x) => s.roles[x] !== 'Vampir');
    case 'Şifacı':
      return s.alive;
    case 'Kâhin':
      return s.alive.filter((x) => x !== p);
    default:
      return [];
  }
}
function village(c: Context, s: ArcadeState) {
  const night = s.stage === 'gece';
  const votes: Table<number> = {};
  for (const [p, x] of Object.entries(s.choices)) {
    if (!night || s.roles[p] === 'Vampir') votes[x] = (votes[x] ?? 0) + 1;
    if (night && s.roles[p] === 'Kâhin')
      s.clues[p] = s.names[x] + (s.roles[x] === 'Vampir' ? ' bir vampir.' : ' vampir değil.');
  }
  const top = Math.max(...Object.values(votes));
  const tied = Object.keys(votes).filter((x) => votes[x] === top);
  const victim = tied[0];
  const saved = night && s.alive.some((p) => s.roles[p] === 'Şifacı' && s.choices[p] === victim);
  let msg = 'Kimse elenmedi.';
  if (victim && tied.length === 1 && !saved) {
    s.alive = s.alive.filter((p) => p !== victim);
    msg = s.names[victim] + ' elendi · ' + s.roles[victim];
  }
  s.log.unshift(s.day + '. ' + s.stage + ' · ' + msg);
  const vampires = s.alive.filter((p) => s.roles[p] === 'Vampir').length;
  if (!vampires || 2 * vampires >= s.alive.length || (!night && s.day >= 10)) {
    const draw = vampires > 0 && 2 * vampires < s.alive.length;
    for (const p of s.ids) s.scores[p] = draw ? 50 : (s.roles[p] === 'Vampir') === !!vampires ? 100 : 0;
    finish(c, s, draw ? '10 gün doldu · Berabere' : vampires ? 'Vampirler kazandı!' : 'Köy kazandı!');
  } else {
    if (!night) s.day++;
    stage(c, s, night ? 'gündüz' : 'gece');
  }
}
function advance(c: Context, s: ArcadeState) {
  if (s.phase === 'finished') return false;
  switch (s.stage) {
    case 'sonuç':
      if (
        s.roundNumber >= s.settings.rounds ||
        c.activePlayers.length < GAME_CATALOG[s.gameId].minPlayers
      ) {
        s.phase = 'finished';
        c.onGameFinished(s.ids);
      } else Object.assign(s, start(c, s.gameId, s.settings, s.roundNumber + 1, s.letters));
      break;
    case 'hamle':
      play(c, s);
      break;
    case 'çekiliş':
      draw(c, s);
      break;
    case 'gece':
    case 'gündüz':
      village(c, s);
      break;
    case 'yaz':
      for (const category of range(categories.length))
        for (const owner of s.ids) {
          const text = s.answers[owner]?.[category];
          if (text)
            s.entries.push({ owner, text, category, key: String(s.entries.length), yes: 0, no: 0 });
        }
      if (s.entries.length) stage(c, s, 'incele', Math.max(30, Math.min(120, s.entries.length * 2)));
      else scoreWords(c, s);
      break;
    case 'incele': {
      const n = s.entries.filter((e) => e.challenger).length;
      if (n) stage(c, s, 'oyla', Math.min(120, 15 + n * 7));
      else scoreWords(c, s);
      break;
    }
    case 'oyla':
      scoreWords(c, s);
  }
  return true;
}
function done(s: ArcadeState) {
  if (s.stage === 'yaz') return s.ids.every((p) => s.answers[p]);
  if (s.stage === 'oyla')
    return s.entries.every(
      (e) => !e.challenger || s.ids.every((p) => p === e.owner || s.ballots[e.key]?.[p]),
    );
  if (s.gameId === 'vampir' && s.phase === 'question')
    return s.alive.every((p) => !targets(s, p).length || s.choices[p]);
  return false;
}
export function arcadeModule(id: ArcadeId): GameModule<ArcadeState> {
  return {
    id,
    meta: GAME_CATALOG[id],
    createInitialState(c, o) {
      return start(
        c,
        id,
        o?.settings && 'rounds' in o.settings ? o.settings : DEFAULT_GAME_SETTINGS[id],
      );
    },
    handlePlayerAction(c, s, p, a) {
      const reject = { accepted: false, message: 'Bu hamle şu anda yapılamaz.' };
      if (
        a.kind !== 'party:play' ||
        a.roundId !== s.roundId ||
        !s.ids.includes(p) ||
        s.phase !== 'question' ||
        (s.endsAt !== null && c.now >= s.endsAt)
      )
        return reject;
      const { move, card, pile, target, vote, words } = a;
      if (move === 'write' && s.stage === 'yaz' && words && !s.answers[p]) {
        const clean = words.map((w) =>
          w.trim() ? c.validateText(w.trim(), { minLength: 2, maxLength: 36 }) : null,
        );
        if (
          !clean.some(Boolean) ||
          clean.some((x) => x && (!x.ok || !upper(x.sanitized).startsWith(letter(s))))
        )
          return {
            accepted: false,
            message:
              'En az bir cevap yaz. Her cevap ' +
              letter(s) +
              ' ile başlamalı ve en az iki harf olmalı.',
          };
        s.answers[p] = clean.map((x) => x?.sanitized ?? '');
      } else if (move === 'challenge' && s.stage === 'incele') {
        const e = s.entries.find((x) => x.key === target);
        if (!e || e.owner === p || e.challenger) return reject;
        e.challenger = p;
        s.ballots[e.key] = {};
      } else if (move === 'vote' && s.stage === 'oyla' && vote) {
        const e = s.entries.find((x) => x.key === target);
        if (!e?.challenger || e.owner === p || s.ballots[e.key]?.[p]) return reject;
        s.ballots[e.key]![p] = vote;
        e[vote]++;
      } else if (move === 'target' && target && targets(s, p).includes(target) && !s.choices[p])
        s.choices[p] = target;
      else if (
        move === 'play' &&
        s.stage === 'hamle' &&
        s.turn === p &&
        card !== undefined &&
        (pile === undefined || pile === 0) &&
        s.hands[p]!.includes(card) &&
        matches(card, s.piles[0]!)
      )
        play(c, s, card);
      else if (
        move === 'draw' &&
        s.stage === 'hamle' &&
        s.turn === p &&
        !s.hands[p]!.some((x) => matches(x, s.piles[0]!))
      )
        play(c, s);
      else return reject;
      c.markPlayerAction(p);
      return { accepted: true };
    },
    onTick(c, s) {
      return (
        ((s.endsAt !== null && c.now >= s.endsAt) || (s.settings.autoAdvanceOnAllDone && done(s))) &&
        advance(c, s)
      );
    },
    advanceNextStep: advance,
    adjustTimersForPause: adjustSimplePhaseTimers,
    adjustActiveTimer(s, now, o) {
      const res = applyTimerAdjustment(s.endsAt, now, o);
      s.endsAt = res.nextEndsAt;
      return res.changed;
    },
    updateSettings(s, v) {
      if ('rounds' in v) s.settings = { ...v, rounds: s.settings.rounds };
    },
    wipeUserTexts(s) {
      s.answers = {};
      s.entries = [];
      s.ballots = {};
    },
    handleModAction() {
      return { accepted: false };
    },
    getPublicState(s, viewer) {
      const { roundNumber, phase, roundId, stage, startedAt, endsAt, piles, turn, drawn, day } = s;
      const me = viewer && s.ids.includes(viewer) ? viewer : '';
      const role = s.roles[me];
      return {
        gameId: id,
        roundNumber,
        totalRounds: s.settings.rounds,
        phase,
        roundId,
        stage,
        startedAt,
        endsAt,
        piles,
        cardCue: s.cardCue,
        turn,
        drawn,
        day,
        me,
        role,
        submittedPlayerIds: Object.keys(s.answers),
        hand: s.hands[me] ?? [],
        letter: letter(s),
        answers: s.answers[me],
        log: s.log.slice(0, 4),
        players: s.ids.map((p) => ({
          id: p,
          name: s.names[p]!,
          alive: s.alive.includes(p),
          count: s.hands[p]?.length ?? 0,
          points: s.scores[p] ?? 0,
          role:
            phase === 'reveal' || !s.alive.includes(p) || (role === 'Vampir' && s.roles[p] === 'Vampir')
              ? s.roles[p]
              : undefined,
        })),
        entries: s.entries.map((e) => ({ ...e, vote: s.ballots[e.key]?.[me] })),
        clue: s.clues[me] ?? '',
        choice: s.choices[me],
        targets: targets(s, me),
      };
    },
  };
}
