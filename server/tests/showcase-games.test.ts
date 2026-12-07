import { describe, expect, it } from 'vitest';
import type { GameRuntimeContext } from '../src/games/GameModule.js';
import { loadGameDataPools } from '../src/data/loader.js';
import { wavelengthModule } from '../src/games/wavelength.js';
import { catchLyricsModule } from '../src/games/catchLyrics.js';
import { pixelDrawModule } from '../src/games/pixelDraw.js';
import { validateUserContent } from '../src/security/sanitizer.js';

function createMockCtx(players: Array<{ id: string; nickname: string }>, safeModeEnabled = false) {
  const scores: Record<string, number> = {};
  const modQueue: Array<{ id: string; text: string; kind: string; roundId: string }> = [];
  let finished = false;
  const ctx: GameRuntimeContext = {
    now: 1_000_000,
    safeModeEnabled,
    activePlayers: players.map((p, idx) => ({ ...p, joinedAt: 1000 + idx })),
    getPlayerNickname: (id) => players.find((p) => p.id === id)?.nickname ?? id,
    awardPoints: (playerId, delta) => {
      scores[playerId] = (scores[playerId] ?? 0) + delta;
    },
    markPlayerAction: () => {},
    enqueueModeration: (item) => {
      const id = `mod-${modQueue.length + 1}`;
      modQueue.push({ id, text: item.text, kind: item.kind, roundId: item.roundId });
      return id;
    },
    clearModerationForRound: () => {},
    onRoundFinished: () => {},
    onGameFinished: () => {
      finished = true;
    },
    validateText: (raw, opts) =>
      validateUserContent(raw, {
        minLength: opts?.minLength ?? 1,
        maxLength: opts?.maxLength ?? 80,
      }),
  };
  return { ctx, scores, modQueue, isFinished: () => finished };
}

describe('Data Pools for Package 3', () => {
  it('contains required counts and valid structures for all 3 games', () => {
    const pools = loadGameDataPools();
    expect(pools.wavelength.length).toBeGreaterThanOrEqual(35);
    expect(pools.catchLyrics.length).toBeGreaterThanOrEqual(30);
    for (const item of pools.catchLyrics) {
      expect(item.words.length).toBeGreaterThanOrEqual(4);
      expect(item.words.length).toBeLessThanOrEqual(6);
    }
    expect(pools.pixelDraw.length).toBeGreaterThanOrEqual(50);
  });
});

describe('Wavelength (Dalga Boyu)', () => {
  it('never leaks targetForMedium to non-medium players (even moderators)', () => {
    const { ctx } = createMockCtx([
      { id: 'p1', nickname: 'Ece' },
      { id: 'p2', nickname: 'Batu' },
      { id: 'p3', nickname: 'Deniz' },
    ]);
    const state = wavelengthModule.createInitialState(ctx);
    const otherPlayerId = state.mediumId === 'p1' ? 'p2' : 'p1';

    const mediumView = wavelengthModule.getPublicState(state, state.mediumId, false);
    const otherView = wavelengthModule.getPublicState(state, otherPlayerId, true);

    expect(mediumView.gameId).toBe('wavelength');
    if (mediumView.gameId === 'wavelength' && otherView.gameId === 'wavelength') {
      expect(mediumView.targetForMedium).toBe(state.target);
      expect(otherView.targetForMedium).toBeNull();
      expect(otherView.reveal).toBeUndefined();
    }
  });

  it('scores bullseye, close, edge, miss and medium bonus accurately', () => {
    const players = [
      { id: 'p1', nickname: 'A' },
      { id: 'p2', nickname: 'B' },
      { id: 'p3', nickname: 'C' },
      { id: 'p4', nickname: 'D' },
      { id: 'p5', nickname: 'E' },
    ];
    const { ctx, scores } = createMockCtx(players);
    const state = wavelengthModule.createInitialState(ctx, {
      settings: {
        rounds: 1,
        clueDurationSec: 20,
        guessDurationSec: 15,
        revealDurationSec: 5,
        autoAdvanceOnAllDone: true,
      },
    });
    state.target = 50;

    const clueRes = wavelengthModule.handlePlayerAction(ctx, state, state.mediumId, {
      kind: 'wavelength:clue',
      roundId: state.roundId,
      clue: 'Tam orta nokta',
    });
    expect(clueRes.accepted).toBe(true);
    expect(state.phase).toBe('guessing');

    const guessers = players.filter((p) => p.id !== state.mediumId);
    // +200 (diff 2), +120 (diff 8), +60 (diff 15), +0 (diff 30)
    const vals = [52, 42, 65, 80];
    guessers.forEach((g, idx) => {
      const r = wavelengthModule.handlePlayerAction(ctx, state, g.id, {
        kind: 'wavelength:guess',
        roundId: state.roundId,
        value: vals[idx]!,
      });
      expect(r.accepted).toBe(true);
    });

    expect(state.phase).toBe('reveal');
    expect(scores[guessers[0]!.id]).toBe(200);
    expect(scores[guessers[1]!.id]).toBe(120);
    expect(scores[guessers[2]!.id]).toBe(60);
    expect(scores[guessers[3]!.id] ?? 0).toBe(0);
    expect(scores[state.mediumId]).toBeGreaterThanOrEqual(120);
  });
});

describe('Catch Lyrics (Sözleri Yakala)', () => {
  it('allows retry on wrong order and awards ranked speed points on correct order', () => {
    const players = [
      { id: 'p1', nickname: 'A' },
      { id: 'p2', nickname: 'B' },
    ];
    const { ctx, scores } = createMockCtx(players);
    const state = catchLyricsModule.createInitialState(ctx, {
      settings: {
        rounds: 1,
        roundDurationSec: 12,
        revealDurationSec: 5,
        autoAdvanceOnAllDone: true,
      },
    });

    const item = state.items[0]!;
    const correctIndices = item.words.map((w) => {
      // Find matching unused index in shuffledWords
      return state.shuffledWords.findIndex((sw) => sw === w);
    });
    // Handle duplicate words cleanly
    const used = new Set<number>();
    for (let i = 0; i < item.words.length; i++) {
      const idx = state.shuffledWords.findIndex((sw, j) => sw === item.words[i] && !used.has(j));
      used.add(idx);
      correctIndices[i] = idx;
    }

    const wrongIndices = [...correctIndices].reverse();
    const wrongRes = catchLyricsModule.handlePlayerAction(ctx, state, 'p1', {
      kind: 'catch-lyrics:submit',
      roundId: state.roundId,
      indices: wrongIndices,
    });
    if (wrongIndices.some((v, i) => v !== correctIndices[i])) {
      expect(wrongRes.accepted).toBe(false);
    }

    const ok1 = catchLyricsModule.handlePlayerAction(ctx, state, 'p1', {
      kind: 'catch-lyrics:submit',
      roundId: state.roundId,
      indices: correctIndices,
    });
    expect(ok1.accepted).toBe(true);
    expect(scores['p1']).toBe(200);

    const ok2 = catchLyricsModule.handlePlayerAction(ctx, state, 'p2', {
      kind: 'catch-lyrics:submit',
      roundId: state.roundId,
      indices: correctIndices,
    });
    expect(ok2.accepted).toBe(true);
    expect(scores['p2']).toBe(160);
    expect(state.phase).toBe('reveal');
  });
});

describe('Pixel Draw (10x10 Piksel Çizim)', () => {
  it('enforces 15 updates/sec pixel flooding rate-limit', () => {
    const { ctx } = createMockCtx([
      { id: 'p1', nickname: 'Çizer' },
      { id: 'p2', nickname: 'Tahminci' },
    ]);
    const state = pixelDrawModule.createInitialState(ctx);

    for (let i = 0; i < 15; i++) {
      const res = pixelDrawModule.handlePlayerAction(ctx, state, state.drawerId, {
        kind: 'pixel-draw:stroke',
        roundId: state.roundId,
        deltas: [{ index: i, color: 2 }],
      });
      expect(res.accepted).toBe(true);
    }

    const blocked = pixelDrawModule.handlePlayerAction(ctx, state, state.drawerId, {
      kind: 'pixel-draw:stroke',
      roundId: state.roundId,
      deltas: [{ index: 16, color: 2 }],
    });
    expect(blocked.accepted).toBe(false);
    expect(blocked.message).toContain('15/sn');

    // Undo works after 1 second
    ctx.now += 1001;
    const undoRes = pixelDrawModule.handlePlayerAction(ctx, state, state.drawerId, {
      kind: 'pixel-draw:undo',
      roundId: state.roundId,
    });
    expect(undoRes.accepted).toBe(true);
    expect(state.pixels[14]).toBe(0);
  });

  it('hides correct guess text and awards points to guesser and drawer', () => {
    const { ctx, scores } = createMockCtx([
      { id: 'p1', nickname: 'Çizer' },
      { id: 'p2', nickname: 'Ece' },
    ]);
    const state = pixelDrawModule.createInitialState(ctx, {
      settings: {
        rounds: 1,
        drawDurationSec: 40,
        revealDurationSec: 5,
        autoAdvanceOnAllDone: true,
      },
    });
    const guesserId = state.drawerId === 'p1' ? 'p2' : 'p1';
    const secretWord = state.items[0]!.word;

    const guesserViewBefore = pixelDrawModule.getPublicState(state, guesserId, false);
    if (guesserViewBefore.gameId === 'pixel-draw') {
      expect(guesserViewBefore.secretWordForDrawer).toBeNull();
    }

    const res = pixelDrawModule.handlePlayerAction(ctx, state, guesserId, {
      kind: 'pixel-draw:guess',
      roundId: state.roundId,
      text: secretWord,
    });
    expect(res.accepted).toBe(true);
    expect(scores[guesserId]).toBe(200);
    expect(scores[state.drawerId]).toBe(40);
    expect(state.notifications[0]?.type).toBe('solved');
    expect(state.notifications[0]?.text).not.toContain(secretWord);
    expect(state.notifications[0]?.text).toContain('bildi!');
  });
});
