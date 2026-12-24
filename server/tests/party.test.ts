import { describe, it, expect } from 'vitest';
import {
  type GameActionInput,
  GAME_IDS,
  computeGamePlacements,
  computeOverallScoreForPlayer,
  type GameId,
} from '@yilbasi/shared';
import { arcadeModule } from '../src/games/arcade.js';
import type { GameRuntimeContext } from '../src/games/GameModule.js';
const ctx = {
  now: 5000,
  activePlayers: Array.from('abcd', (id) => ({ id, nickname: id, joinedAt: 1 })),
  validateText: (sanitized: string) => ({ ok: true, sanitized }),
  markPlayerAction() {},
  onRoundFinished() {},
  awardPoints() {},
  getPlayerNickname: (id: string) => id,
} as unknown as GameRuntimeContext;
describe('Yayın ligi', () => {
  it('5 farklı oyun, eşit dereceler, sıfır puan, tekrarlar ve en iyi 5', () => {
    expect(new Set(GAME_IDS).size).toBe(5);
    const record = (gameId: GameId, score: number) => ({
      id: gameId,
      gameId,
      finishedAt: 0,
      results: computeGamePlacements(
        [score, score, 0].map((v, i) => ({ playerId: String(i), score: v, joinedAt: i })),
        500,
      ),
    });
    const games = [
      record('manifest-quiz', 500),
      record('onu', 475),
      record('onu', 500),
      record('tombala', 300),
      record('isim', 400),
      record('vampir', 450),
    ];
    expect(games[0]!.results.map((p) => p.rank)).toEqual([1, 1, 3]);
    expect(computeOverallScoreForPlayer('0', games, 5)).toEqual({
      overallPoints: 430,
      bestGamePoints: [100, 100, 90, 80, 60],
      gamesPlayedCount: 5,
    });
    expect(computeOverallScoreForPlayer('2', games, 'all').overallPoints).toBe(0);
  });
});
type Move = Omit<Extract<GameActionInput, { kind: 'party:play' }>, 'roundId' | 'kind'>;
function setup(id: Parameters<typeof arcadeModule>[0]) {
  const mod = arcadeModule(id);
  const s = mod.createInitialState(ctx);
  const send = (p: string, m: Move) =>
    mod.handlePlayerAction(ctx, s, p, { kind: 'party:play', roundId: s.roundId, ...m }).accepted;
  return {
    s,
    send,
    next: () => mod.advanceNextStep(ctx, s),
    view: (p: string) => mod.getPublicState(s, p, true),
  };
}
it('Cırrık kuşu için itiraz, tek oy, çoğunluk, ortak cevap', () => {
  const { s, send, next, view } = setup('isim');
  s.letters[0] = 'C';
  const move = { move: 'write', words: ['Can', 'Ceyhan', 'cırrık kuşu', '', ''] } as const;
  expect(send('a', { ...move, words: [...move.words] })).toBe(true);
  expect(JSON.stringify(view('b'))).not.toContain('cırrık');
  expect(send('b', { move: 'write', words: ['can', '', '', '', ''] })).toBe(true);
  next();
  const target = s.entries.find((e) => e.category === 2)!.key;
  expect(send('a', { move: 'challenge', target })).toBe(false);
  expect(send('b', { move: 'challenge', target })).toBe(true);
  next();
  const ballot = { move: 'vote', target, vote: 'no' } as const;
  expect(send('a', ballot)).toBe(false);
  expect(send('b', ballot)).toBe(true);
  expect(send('b', ballot)).toBe(false);
  send('c', ballot);
  send('d', { ...ballot, vote: 'yes' });
  next();
  expect(s.scores).toEqual({ a: 30, b: 10 });
});
it('ONU tek açık kart, geçerli hamleler ve kart sesleri', () => {
  const { s, send, view } = setup('onu');
  const [a, b, c, d] = s.ids as [string, string, string, string];
  expect(s.piles).toHaveLength(1);
  expect(view('')).toMatchObject({ hand: [], cardCue: 'shuffle' });
  s.piles = [3];
  s.hands[a] = [15, 13];
  s.hands[b] = [25];
  s.hands[c] = [19, 6];
  s.hands[d] = [22, 5];
  expect(send(b, { move: 'play', card: 25 })).toBe(false);
  expect(send(a, { move: 'play', card: 15 })).toBe(false);
  expect(send(a, { move: 'play', card: 13, pile: 1 })).toBe(false);
  expect(send(a, { move: 'draw' })).toBe(false);
  expect(send(a, { move: 'play', card: 13 })).toBe(true);
  expect(view(b)).toMatchObject({ cardCue: 'play', piles: [13] });
  expect(send(b, { move: 'draw' })).toBe(true);
  expect(view(c)).toMatchObject({ cardCue: 'draw' });
  expect(send(c, { move: 'play', card: 19 })).toBe(true);
  expect(send(d, { move: 'play', card: 5 })).toBe(true);
  expect(send(a, { move: 'play', card: 15 })).toBe(true);
  expect(s.scores[a]).toBe(100);
});
it('Tombala kartları ve tekrarsız çekiliş', () => {
  const { s, next } = setup('tombala');
  for (const hand of Object.values(s.hands)) {
    expect(new Set(hand.filter(Boolean)).size).toBe(15);
    for (let i = 0; i < 3; i++) expect(hand.slice(i * 9, i * 9 + 9).filter(Boolean)).toHaveLength(5);
  }
  for (let i = 0; i < 90 && s.phase === 'question'; i++) next();
  expect(new Set(s.drawn).size).toBe(s.drawn.length);
  expect(s.lines).toBe(3);
  expect(Object.values(s.scores)).toContain(100);
});
it('Vampir gizliliği, şifa, kehanet ve köyün zaferi', () => {
  const { s, next, send, view } = setup('vampir');
  s.roles = { a: 'Vampir', b: 'Şifacı', c: 'Kâhin', d: 'Köylü' };
  expect(JSON.stringify(view('d'))).not.toContain('Vampir');
  for (const p of ['a', 'b']) send(p, { move: 'target', target: 'd' });
  send('c', { move: 'target', target: 'a' });
  next();
  expect(s.alive.length).toBe(4);
  expect(view('c')).toMatchObject({ clue: 'a bir vampir.' });
  for (const p of ['b', 'c', 'd']) send(p, { move: 'target', target: 'a' });
  next();
  expect(s.scores).toEqual({ a: 0, b: 100, c: 100, d: 100 });
});
