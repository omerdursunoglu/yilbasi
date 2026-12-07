import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type PendingModerationItem,
  type WavelengthPublicState,
  type WavelengthSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type WavelengthItem } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
  type TimerAdjustOptions,
} from './GameModule.js';

function getSettings(state: WavelengthInternalState): WavelengthSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS.wavelength;
}

function randomTarget(): number {
  return Math.floor(Math.random() * 101);
}

function pickNextMedium(ctx: GameRuntimeContext, usedMediums: string[]): string {
  const candidates = ctx.activePlayers.filter((p) => !usedMediums.includes(p.id));
  const pool = candidates.length > 0 ? candidates : ctx.activePlayers;
  const picked = shuffleArray(pool)[0];
  return picked?.id ?? usedMediums[0] ?? 'unknown';
}

function scoreGuess(distance: number): {
  points: number;
  tier: 'bullseye' | 'close' | 'edge' | 'miss';
} {
  if (distance <= 4) return { points: 200, tier: 'bullseye' };
  if (distance <= 10) return { points: 120, tier: 'close' };
  if (distance <= 18) return { points: 60, tier: 'edge' };
  return { points: 0, tier: 'miss' };
}

function scoreMedium(distances: number[]): { mediumPoints: number; averageDistance: number | null } {
  if (distances.length === 0) {
    return { mediumPoints: 0, averageDistance: null };
  }
  const avg = distances.reduce((acc, d) => acc + d, 0) / distances.length;
  const hasBullseye = distances.some((d) => d <= 4);
  let mediumPoints = 0;
  if (avg <= 6) mediumPoints = 180;
  else if (avg <= 12) mediumPoints = 130;
  else if (avg <= 20) mediumPoints = 80;
  else if (avg <= 30) mediumPoints = 40;
  if (hasBullseye && mediumPoints < 120) {
    mediumPoints = 120;
  }
  return { mediumPoints, averageDistance: Math.round(avg * 10) / 10 };
}

export interface WavelengthInternalState {
  gameId: 'wavelength';
  phase: 'medium-clue' | 'guessing' | 'reveal' | 'finished';
  settings: WavelengthSettings;
  items: WavelengthItem[];
  roundIndex: number;
  roundId: string;
  mediumId: string;
  usedMediums: string[];
  target: number;
  clue: string | null;
  clueStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  startedAt: number;
  endsAt: number | null;
  guesses: Record<string, number>;
  revealData?: WavelengthPublicState['reveal'];
  participants: string[];
}

function finalizeReveal(ctx: GameRuntimeContext, state: WavelengthInternalState): void {
  const settings = getSettings(state);
  const guessEntries = Object.entries(state.guesses).map(([playerId, value]) => {
    const distance = Math.abs(value - state.target);
    const { points, tier } = scoreGuess(distance);
    if (points > 0) {
      ctx.awardPoints(playerId, points, true);
    }
    return {
      playerId,
      nickname: ctx.getPlayerNickname(playerId),
      value,
      distance,
      points,
      tier,
    };
  });

  guessEntries.sort((a, b) => a.distance - b.distance);
  const { mediumPoints, averageDistance } = scoreMedium(guessEntries.map((g) => g.distance));
  if (mediumPoints > 0 && state.mediumId !== 'unknown') {
    ctx.awardPoints(state.mediumId, mediumPoints, true);
  }

  state.revealData = {
    target: state.target,
    guesses: guessEntries,
    mediumPoints,
    averageDistance,
  };

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);
  ctx.clearModerationForRound(state.roundId);

  const roundParticipants = Array.from(
    new Set([state.mediumId, ...Object.keys(state.guesses)].filter((id) => id !== 'unknown'))
  );
  for (const id of roundParticipants) {
    if (!state.participants.includes(id)) {
      state.participants.push(id);
    }
  }
  ctx.onRoundFinished(`wavelength-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceRoundOrFinish(ctx: GameRuntimeContext, state: WavelengthInternalState): void {
  const settings = getSettings(state);
  const nextIndex = state.roundIndex + 1;
  if (nextIndex >= state.items.length) {
    state.phase = 'finished';
    state.endsAt = null;
    ctx.onGameFinished(state.participants);
    return;
  }

  const nextMedium = pickNextMedium(ctx, state.usedMediums);
  state.roundIndex = nextIndex;
  state.roundId = `wl-${crypto.randomUUID().slice(0, 8)}`;
  state.mediumId = nextMedium;
  state.usedMediums.push(nextMedium);
  state.target = randomTarget();
  state.clue = null;
  state.clueStatus = 'none';
  state.guesses = {};
  state.revealData = undefined;
  state.phase = 'medium-clue';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.clueDurationSec);
}

export const wavelengthModule: GameModule<WavelengthInternalState> = {
  id: 'wavelength',
  meta: GAME_CATALOG.wavelength,

  createInitialState(ctx, options) {
    const settings: WavelengthSettings =
      options?.settings && 'clueDurationSec' in options.settings && 'guessDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS.wavelength };
    const pools = loadGameDataPools();
    const items = shuffleArray(pools.wavelength).slice(0, settings.rounds);
    const mediumId = pickNextMedium(ctx, []);

    return {
      gameId: 'wavelength',
      phase: 'medium-clue',
      settings,
      items,
      roundIndex: 0,
      roundId: `wl-${crypto.randomUUID().slice(0, 8)}`,
      mediumId,
      usedMediums: [mediumId],
      target: randomTarget(),
      clue: null,
      clueStatus: 'none',
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.clueDurationSec),
      guesses: {},
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'wavelength:clue') {
      if (state.phase !== 'medium-clue' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (playerId !== state.mediumId) {
        return { accepted: false, message: 'Sadece bu turun Medyumu ipucu yazabilir.' };
      }
      if (state.clueStatus === 'approved' || state.clueStatus === 'pending-mod') {
        return { accepted: false, message: 'İpucu zaten gönderildi.' };
      }

      const v = ctx.validateText(action.clue, { minLength: 1, maxLength: 50 });
      if (!v.ok) {
        return { accepted: false, message: v.reasons[0] ?? 'Geçersiz ipucu.' };
      }
      const wordCount = v.sanitized.split(/\s+/).filter(Boolean).length;
      if (wordCount < 1 || wordCount > 4) {
        return { accepted: false, message: 'İpucu 1 ile 4 kelime arasında olmalıdır.' };
      }

      state.clue = v.sanitized;
      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      if (ctx.safeModeEnabled) {
        state.clueStatus = 'pending-mod';
        ctx.enqueueModeration({
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          gameId: 'wavelength',
          roundId: state.roundId,
          kind: 'wavelength-clue',
          text: v.sanitized,
        });
        return { accepted: true, message: 'İpucu moderatör onayına gönderildi.' };
      }

      state.clueStatus = 'approved';
      state.phase = 'guessing';
      state.startedAt = ctx.now;
      state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
      return { accepted: true };
    }

    if (action.kind === 'wavelength:guess') {
      if (state.phase !== 'guessing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (playerId === state.mediumId) {
        return { accepted: false, message: 'Medyum kendi turunda tahmin yapamaz.' };
      }
      if (state.guesses[playerId] !== undefined) {
        return { accepted: false, message: 'Tahminin zaten kilitlendi.' };
      }

      const clamped = Math.max(0, Math.min(100, Math.round(action.value)));
      state.guesses[playerId] = clamped;
      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      const settings = getSettings(state);
      if (settings.autoAdvanceOnAllDone) {
        const eligible = ctx.activePlayers.filter((p) => p.id !== state.mediumId);
        if (eligible.length > 0 && eligible.every((p) => state.guesses[p.id] !== undefined)) {
          finalizeReveal(ctx, state);
        }
      }
      return { accepted: true };
    }

    return { accepted: false, silent: true };
  },

  handleModAction() {
    return { accepted: false, silent: true };
  },

  onModerateItem(ctx, state, item: PendingModerationItem, decision: 'approve' | 'reject') {
    if (item.kind !== 'wavelength-clue' || item.roundId !== state.roundId) return;
    if (state.phase !== 'medium-clue') return;

    if (decision === 'approve') {
      state.clue = item.text;
      state.clueStatus = 'approved';
      state.phase = 'guessing';
      state.startedAt = ctx.now;
      state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
    } else {
      state.clue = null;
      state.clueStatus = 'rejected';
    }
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    if (state.endsAt === null || ctx.now < state.endsAt) return false;

    if (state.phase === 'medium-clue') {
      if (state.clueStatus === 'approved' && state.clue) {
        state.phase = 'guessing';
        state.startedAt = ctx.now;
        state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
      } else {
        finalizeReveal(ctx, state);
      }
      return true;
    }

    if (state.phase === 'guessing') {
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
    if (state.phase === 'medium-clue') {
      if (state.clue && state.clueStatus !== 'rejected') {
        state.clueStatus = 'approved';
        state.phase = 'guessing';
        state.startedAt = ctx.now;
        state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
      } else {
        finalizeReveal(ctx, state);
      }
      return true;
    }
    if (state.phase === 'guessing') {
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
    if ('clueDurationSec' in settings && 'guessDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts(state) {
    state.clue = null;
  },

  getPublicState(state, viewerPlayerId, _isMod): WavelengthPublicState {
    const currentItem = state.items[state.roundIndex] ?? { id: 'wl-fallback', left: 'Soğuk', right: 'Sıcak' };
    const isRevealOrDone = state.phase === 'reveal' || state.phase === 'finished';
    const isMedium = viewerPlayerId !== null && viewerPlayerId === state.mediumId;

    return {
      gameId: 'wavelength',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.items.length,
      scale: { left: currentItem.left, right: currentItem.right },
      mediumId: state.mediumId,
      mediumNickname: ctxGetNicknameFallback(state.mediumId),
      clue: state.clueStatus === 'approved' || isMedium ? state.clue : null,
      clueStatus: state.clueStatus,
      // KRİTİK: Gizli hedef asla başka oyuncunun payload'ında yer almaz!
      targetForMedium: isMedium || isRevealOrDone ? state.target : null,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      guessedPlayerIds: Object.keys(state.guesses),
      myGuess: viewerPlayerId && state.guesses[viewerPlayerId] !== undefined ? state.guesses[viewerPlayerId]! : null,
      reveal: isRevealOrDone ? state.revealData : undefined,
    };
  },
};

function ctxGetNicknameFallback(playerId: string): string {
  return playerId === 'unknown' ? 'Medyum' : playerId;
}

export function enrichWavelengthNicknames(
  pub: WavelengthPublicState,
  getNickname: (playerId: string) => string
): WavelengthPublicState {
  return {
    ...pub,
    mediumNickname: getNickname(pub.mediumId),
    reveal: pub.reveal
      ? {
          ...pub.reveal,
          guesses: pub.reveal.guesses.map((g) => ({
            ...g,
            nickname: getNickname(g.playerId),
          })),
        }
      : undefined,
  };
}
