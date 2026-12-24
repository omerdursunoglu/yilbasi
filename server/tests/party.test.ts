import { describe, it, expect } from 'vitest';
import {
  ARCADE_IDS,
  GAME_IDS,
  computeGamePlacements,
  computeOverallScoreForPlayer,
  type GameId,
} from '@yilbasi/shared';
import { arcadeModule } from '../src/games/arcade.js';
import type { GameRuntimeContext } from '../src/games/GameModule.js';
const ctx = {
  now: 5000,
  activePlayers: [],
  markPlayerAction() {},
  onRoundFinished() {},
  awardPoints() {},
  getPlayerNickname: (id: string) => id,
} as unknown as GameRuntimeContext;
describe('Yayın ligi', () => {
  it('10 farklı oyun, eşit dereceler, sıfır puan, tekrarlar ve en iyi 5', () => {
    expect(new Set(GAME_IDS).size).toBe(10);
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
      record('pulse', 475),
      record('pulse', 500),
      record('sum', 300),
      record('word', 400),
      record('maze', 450),
      record('bid', 100),
    ];
    expect(games[0]!.results.map((p) => p.rank)).toEqual([1, 1, 3]);
    expect(computeOverallScoreForPlayer('0', games, 5)).toEqual({
      overallPoints: 430,
      bestGamePoints: [100, 100, 90, 80, 60],
      gamesPlayedCount: 6,
    });
    expect(computeOverallScoreForPlayer('2', games, 'all').overallPoints).toBe(0);
  });
  for (const id of ARCADE_IDS)
    it(id + ' • çözüm, gizlilik, tek yanıt, süre ve sonuç', () => {
      const mod = arcadeModule(id);
      for (let n = 0; n < 10; n++) {
        const s = mod.createInitialState(ctx, {
          settings: {
            rounds: 10,
            autoAdvanceOnAllDone: true,
            questionDurationSec: 15,
            revealDurationSec: 5,
          },
        });
        for (let k = 0; k < 10; k++) {
          if (s.phase === 'preview') mod.advanceNextStep(ctx, s);
          const send = (p: string, picks: number[], now = ctx.now) =>
            mod.handlePlayerAction({ ...ctx, now }, s, p, {
              kind: 'arcade:lock',
              roundId: s.roundId,
              picks,
            }).accepted;
          const correct = id === 'bid' ? [7] : id === 'poll' ? [1, 50] : s.solution;
          expect(send('a', correct, s.endsAt!)).toBe(false);
          expect(send('a', correct)).toBe(true);
          expect(send('a', correct)).toBe(false);
          const view = mod.getPublicState(s, 'b', true);
          expect(view).toMatchObject({ mine: null });
          expect(JSON.stringify(view)).not.toContain('solution');
          if (id === 'bid') {
            send('b', [8]);
            send('c', [8]);
          }
          if (id === 'poll') {
            send('b', [0, 50]);
            send('c', [1, 50]);
          }
          mod.advanceNextStep(ctx, s);
          expect(s.scores.a).toBe(100);
          if (id === 'bid') expect(s.scores.b).toBe(0);
          if (k < 9) mod.advanceNextStep(ctx, s);
        }
      }
    });
});
