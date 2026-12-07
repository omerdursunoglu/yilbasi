import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type PixelDrawPublicState,
  type PixelDrawSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type PixelDrawItem } from '../data/loader.js';
import { isFuzzyAnswerMatch } from '../security/sanitizer.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
  type TimerAdjustOptions,
} from './GameModule.js';

const MAX_PIXEL_UPDATES_PER_SEC = 15;
const MAX_HISTORY_SNAPSHOTS = 30;

function getSettings(state: PixelDrawInternalState): PixelDrawSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['pixel-draw'];
}

function emptyPixels(): number[] {
  return new Array<number>(100).fill(0);
}

function pickNextDrawer(ctx: GameRuntimeContext, usedDrawers: string[]): string {
  const candidates = ctx.activePlayers.filter((p) => !usedDrawers.includes(p.id));
  const pool = candidates.length > 0 ? candidates : ctx.activePlayers;
  const picked = shuffleArray(pool)[0];
  return picked?.id ?? usedDrawers[0] ?? 'unknown';
}

function checkPixelRateLimit(state: PixelDrawInternalState, now: number): boolean {
  const cutoff = now - 1000;
  state.strokeTimestamps = state.strokeTimestamps.filter((ts) => ts > cutoff);
  if (state.strokeTimestamps.length >= MAX_PIXEL_UPDATES_PER_SEC) {
    return false;
  }
  state.strokeTimestamps.push(now);
  return true;
}

export interface PixelDrawInternalState {
  gameId: 'pixel-draw';
  phase: 'drawing' | 'reveal' | 'finished';
  settings: PixelDrawSettings;
  items: PixelDrawItem[];
  roundIndex: number;
  roundId: string;
  drawerId: string;
  usedDrawers: string[];
  pixels: number[];
  history: number[][];
  strokeTimestamps: number[];
  startedAt: number;
  endsAt: number | null;
  solvedOrder: Array<{ playerId: string; points: number; rank: number; at: number }>;
  drawerPoints: number;
  lastGuessAtByPlayer: Record<string, number>;
  notifications: PixelDrawPublicState['notifications'];
  participants: string[];
}

function finalizeReveal(ctx: GameRuntimeContext, state: PixelDrawInternalState): void {
  const settings = getSettings(state);
  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);

  const roundParticipants = Array.from(
    new Set([state.drawerId, ...state.solvedOrder.map((s) => s.playerId)].filter((id) => id !== 'unknown'))
  );
  for (const id of roundParticipants) {
    if (!state.participants.includes(id)) {
      state.participants.push(id);
    }
  }
  ctx.onRoundFinished(`pixel-draw-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceRoundOrFinish(ctx: GameRuntimeContext, state: PixelDrawInternalState): void {
  const settings = getSettings(state);
  const nextIndex = state.roundIndex + 1;
  if (nextIndex >= state.items.length) {
    state.phase = 'finished';
    state.endsAt = null;
    ctx.onGameFinished(state.participants);
    return;
  }

  const nextDrawer = pickNextDrawer(ctx, state.usedDrawers);
  state.roundIndex = nextIndex;
  state.roundId = `pd-${crypto.randomUUID().slice(0, 8)}`;
  state.drawerId = nextDrawer;
  state.usedDrawers.push(nextDrawer);
  state.pixels = emptyPixels();
  state.history = [];
  state.strokeTimestamps = [];
  state.solvedOrder = [];
  state.drawerPoints = 0;
  state.lastGuessAtByPlayer = {};
  state.notifications = [];
  state.phase = 'drawing';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.drawDurationSec);
}

export const pixelDrawModule: GameModule<PixelDrawInternalState> = {
  id: 'pixel-draw',
  meta: GAME_CATALOG['pixel-draw'],

  createInitialState(ctx, options) {
    const settings: PixelDrawSettings =
      options?.settings && 'drawDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['pixel-draw'] };
    const pools = loadGameDataPools();
    const items = shuffleArray(pools.pixelDraw).slice(0, settings.rounds);
    const drawerId = pickNextDrawer(ctx, []);

    return {
      gameId: 'pixel-draw',
      phase: 'drawing',
      settings,
      items,
      roundIndex: 0,
      roundId: `pd-${crypto.randomUUID().slice(0, 8)}`,
      drawerId,
      usedDrawers: [drawerId],
      pixels: emptyPixels(),
      history: [],
      strokeTimestamps: [],
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.drawDurationSec),
      solvedOrder: [],
      drawerPoints: 0,
      lastGuessAtByPlayer: {},
      notifications: [],
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (
      action.kind === 'pixel-draw:stroke' ||
      action.kind === 'pixel-draw:undo' ||
      action.kind === 'pixel-draw:clear'
    ) {
      if (state.phase !== 'drawing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (playerId !== state.drawerId) {
        return { accepted: false, message: 'Sadece bu turun çizeri tuvali kullanabilir.' };
      }
      if (!checkPixelRateLimit(state, ctx.now)) {
        return { accepted: false, message: 'Çok hızlı çizim güncellemesi (maks. 15/sn).' };
      }

      if (action.kind === 'pixel-draw:stroke') {
        let changed = false;
        const snapshot = [...state.pixels];
        for (const d of action.deltas) {
          if (state.pixels[d.index] !== d.color) {
            state.pixels[d.index] = d.color;
            changed = true;
          }
        }
        if (changed) {
          state.history.push(snapshot);
          if (state.history.length > MAX_HISTORY_SNAPSHOTS) {
            state.history.shift();
          }
        }
      } else if (action.kind === 'pixel-draw:undo') {
        const prev = state.history.pop();
        if (prev) {
          state.pixels = prev;
        }
      } else if (action.kind === 'pixel-draw:clear') {
        if (state.pixels.some((c) => c !== 0)) {
          state.history.push([...state.pixels]);
          if (state.history.length > MAX_HISTORY_SNAPSHOTS) {
            state.history.shift();
          }
          state.pixels = emptyPixels();
        }
      }

      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    if (action.kind === 'pixel-draw:guess') {
      if (state.phase !== 'drawing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (playerId === state.drawerId) {
        return { accepted: false, message: 'Çizen oyuncu tahmin gönderemez.' };
      }
      if (state.solvedOrder.some((s) => s.playerId === playerId)) {
        return { accepted: false, message: 'Doğru cevabı zaten buldun!' };
      }

      const lastAt = state.lastGuessAtByPlayer[playerId] ?? 0;
      if (ctx.now - lastAt < 350) {
        return { accepted: false, message: 'Çok hızlı tahmin gönderiyorsun.' };
      }
      state.lastGuessAtByPlayer[playerId] = ctx.now;

      const v = ctx.validateText(action.text, { minLength: 1, maxLength: 60 });
      if (!v.ok) {
        return { accepted: false, message: v.reasons[0] ?? 'Geçersiz tahmin.' };
      }

      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      const item = state.items[state.roundIndex]!;
      const nickname = ctx.getPlayerNickname(playerId);
      const isCorrect = isFuzzyAnswerMatch(v.sanitized, item.word, item.aliases);

      if (isCorrect) {
        const rank = state.solvedOrder.length + 1;
        let points = 80;
        if (rank === 1) points = 200;
        else if (rank === 2) points = 150;
        else if (rank === 3) points = 120;

        state.solvedOrder.push({ playerId, points, rank, at: ctx.now });
        ctx.awardPoints(playerId, points, true);

        if (state.drawerId !== 'unknown') {
          state.drawerPoints += 40;
          ctx.awardPoints(state.drawerId, 40, true);
        }

        // Doğru tahmin metni GİZLENİR, sadece bildi bildirimi düşer!
        state.notifications.push({
          id: `pdn-${crypto.randomUUID().slice(0, 6)}`,
          playerId,
          nickname,
          type: 'solved',
          text: `🎉 ${nickname} bildi!`,
          at: ctx.now,
        });
        if (state.notifications.length > 12) {
          state.notifications.shift();
        }

        const settings = getSettings(state);
        if (settings.autoAdvanceOnAllDone) {
          const guessers = ctx.activePlayers.filter((p) => p.id !== state.drawerId);
          if (
            guessers.length > 0 &&
            guessers.every((p) => state.solvedOrder.some((s) => s.playerId === p.id))
          ) {
            finalizeReveal(ctx, state);
          }
        }
        return { accepted: true };
      }

      state.notifications.push({
        id: `pdn-${crypto.randomUUID().slice(0, 6)}`,
        playerId,
        nickname,
        type: 'wrong-guess',
        text: v.sanitized,
        at: ctx.now,
      });
      if (state.notifications.length > 12) {
        state.notifications.shift();
      }
      return { accepted: true };
    }

    return { accepted: false, silent: true };
  },

  handleModAction() {
    return { accepted: false, silent: true };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    if (state.endsAt === null || ctx.now < state.endsAt) return false;

    if (state.phase === 'drawing') {
      finalizeReveal(ctx, state);
      return true;
    }

    if (state.phase === 'reveal') {
      advanceRoundOrFinish(ctx, state);
      return true;
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'finished') return false;
    if (state.phase === 'drawing') {
      finalizeReveal(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      advanceRoundOrFinish(ctx, state);
      return true;
    }
    return false;
  },

  adjustTimersForPause(state, pausedDurationMs) {
    adjustSimplePhaseTimers(state, pausedDurationMs);
  },

  adjustActiveTimer(state, now, opts: TimerAdjustOptions) {
    const res = applyTimerAdjustment(state.endsAt, now, opts);
    if (res.changed) {
      state.endsAt = res.nextEndsAt;
    }
    return res.changed;
  },

  updateSettings(state, settings) {
    if ('drawDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts(state) {
    state.notifications = [];
  },

  getPublicState(state, viewerPlayerId, _isMod): PixelDrawPublicState {
    const item = state.items[state.roundIndex]!;
    const isRevealOrDone = state.phase === 'reveal' || state.phase === 'finished';
    const isDrawer = viewerPlayerId !== null && viewerPlayerId === state.drawerId;

    return {
      gameId: 'pixel-draw',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.items.length,
      drawerId: state.drawerId,
      drawerNickname: state.drawerId,
      category: item.category,
      pixels: [...state.pixels],
      secretWordForDrawer: isDrawer ? item.word : null,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      solvedPlayerIds: state.solvedOrder.map((s) => s.playerId),
      mySolved: viewerPlayerId ? state.solvedOrder.some((s) => s.playerId === viewerPlayerId) : false,
      notifications: state.notifications.map((n) => ({ ...n })),
      reveal: isRevealOrDone
        ? {
            word: item.word,
            category: item.category,
            solvedBy: state.solvedOrder.map((s) => ({
              playerId: s.playerId,
              nickname: s.playerId,
              points: s.points,
              rank: s.rank,
            })),
            drawerPoints: state.drawerPoints,
          }
        : undefined,
    };
  },
};

export function enrichPixelDrawNicknames(
  pub: PixelDrawPublicState,
  getNickname: (playerId: string) => string
): PixelDrawPublicState {
  return {
    ...pub,
    drawerNickname: getNickname(pub.drawerId),
    notifications: pub.notifications.map((n) => ({
      ...n,
      nickname: getNickname(n.playerId),
    })),
    reveal: pub.reveal
      ? {
          ...pub.reveal,
          solvedBy: pub.reveal.solvedBy.map((s) => ({
            ...s,
            nickname: getNickname(s.playerId),
          })),
        }
      : undefined,
  };
}
