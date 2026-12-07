import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type ClosestShotPublicState,
  type ClosestShotSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type ClosestShotItem } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

interface ClosestShotSubmission {
  value: number;
  submittedAt: number;
}

export interface ClosestShotInternalState {
  gameId: 'closest-shot';
  phase: 'answering' | 'reveal' | 'finished';
  settings: ClosestShotSettings;
  questions: ClosestShotItem[];
  roundIndex: number;
  roundId: string;
  startedAt: number;
  endsAt: number | null;
  submissions: Record<string, ClosestShotSubmission>;
  participants: string[];
  revealData?: ClosestShotPublicState['reveal'];
}

function getSettings(state: ClosestShotInternalState): ClosestShotSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['closest-shot'];
}

function revealRound(ctx: GameRuntimeContext, state: ClosestShotInternalState): void {
  const q = state.questions[state.roundIndex] ?? state.questions[0]!;
  const entriesRaw = Object.entries(state.submissions).map(([playerId, sub]) => ({
    playerId,
    guess: sub.value,
    submittedAt: sub.submittedAt,
    distance: Math.abs(sub.value - q.answer),
  }));

  entriesRaw.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    return a.submittedAt - b.submittedAt;
  });

  const maxDist = entriesRaw.reduce((acc, e) => Math.max(acc, e.distance), 0);
  const roundParticipants: string[] = [];

  const entries: NonNullable<ClosestShotPublicState['reveal']>['entries'] = entriesRaw.map(
    (entry, idx) => {
      roundParticipants.push(entry.playerId);
      const rank = idx + 1;
      let basePoints = 0;
      if (rank === 1) basePoints = 200;
      else if (rank === 2) basePoints = 150;
      else if (rank === 3) basePoints = 100;
      else {
        const closeness = maxDist > 0 ? 1 - entry.distance / maxDist : 1;
        basePoints = Math.min(80, Math.max(20, Math.round(20 + 60 * closeness)));
      }

      const exactBonus = entry.distance === 0;
      const points = basePoints + (exactBonus ? 100 : 0);
      ctx.awardPoints(entry.playerId, points, true);

      return {
        playerId: entry.playerId,
        nickname: ctx.getPlayerNickname(entry.playerId),
        guess: entry.guess,
        distance: Number(entry.distance.toFixed(2)),
        rank,
        points,
        exactBonus,
      };
    }
  );

  const allValues = [q.answer, ...entries.map((e) => e.guess)];
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);

  state.revealData = {
    answer: q.answer,
    unit: q.unit,
    funFact: q.funFact,
    minValue,
    maxValue,
    entries,
  };
  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
  ctx.onRoundFinished(`closest-shot-round-${state.roundIndex + 1}`, roundParticipants);
}

function nextRoundOrFinish(ctx: GameRuntimeContext, state: ClosestShotInternalState): boolean {
  if (state.roundIndex + 1 >= state.questions.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  state.phase = 'answering';
  state.roundId = `cs-${crypto.randomUUID().slice(0, 8)}`;
  state.submissions = {};
  state.revealData = undefined;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).answeringDurationSec);
  return true;
}

export const closestShotModule: GameModule<ClosestShotInternalState> = {
  id: 'closest-shot',
  meta: GAME_CATALOG['closest-shot'],

  createInitialState(ctx, options) {
    const settings: ClosestShotSettings =
      options?.settings &&
      'answeringDurationSec' in options.settings &&
      !('reviewDurationSec' in options.settings)
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['closest-shot'] };

    const pools = loadGameDataPools();
    const questions = shuffleArray(pools.closestShot).slice(0, settings.rounds);

    return {
      gameId: 'closest-shot',
      phase: 'answering',
      settings,
      questions,
      roundIndex: 0,
      roundId: `cs-${crypto.randomUUID().slice(0, 8)}`,
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.answeringDurationSec),
      submissions: {},
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'closest-shot:submit') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'answering' || action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    if (state.submissions[playerId]) {
      return { accepted: false, silent: true };
    }
    if (!Number.isFinite(action.value)) {
      return { accepted: false, message: 'Geçerli bir sayı girin.' };
    }

    state.submissions[playerId] = {
      value: action.value,
      submittedAt: ctx.now,
    };
    if (!state.participants.includes(playerId)) state.participants.push(playerId);
    ctx.markPlayerAction(playerId);
    return { accepted: true };
  },

  handleModAction() {
    return { accepted: false, message: 'Geçersiz moderatör işlemi.' };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'answering') {
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allSubmitted =
        settings.autoAdvanceOnAllDone &&
        activeIds.length > 0 &&
        activeIds.every((id) => Boolean(state.submissions[id]));

      if (allSubmitted || (state.endsAt !== null && ctx.now >= state.endsAt)) {
        revealRound(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'reveal' && state.endsAt !== null && ctx.now >= state.endsAt) {
      return nextRoundOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'answering') {
      revealRound(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      return nextRoundOrFinish(ctx, state);
    }
    return false;
  },

  adjustTimersForPause(state, pausedDurationMs) {
    adjustSimplePhaseTimers(state, pausedDurationMs);
  },

  adjustActiveTimer(state, now, opts) {
    if (state.phase === 'finished') return false;
    const res = applyTimerAdjustment(state.endsAt, now, opts);
    if (res.changed) {
      state.endsAt = res.nextEndsAt;
    }
    return res.changed;
  },

  updateSettings(state, settings) {
    if ('answeringDurationSec' in settings && !('reviewDurationSec' in settings)) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts() {
    // Sadece sayısal tahmin alınıyor.
  },

  getPublicState(state, viewerPlayerId) {
    const q = state.questions[state.roundIndex] ?? state.questions[0]!;
    const out: ClosestShotPublicState = {
      gameId: 'closest-shot',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.questions.length,
      question: {
        id: q.id,
        category: q.category,
        prompt: q.prompt,
        unit: q.unit,
      },
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.submissions),
      myGuess: viewerPlayerId && state.submissions[viewerPlayerId] ? state.submissions[viewerPlayerId]!.value : null,
    };

    // Güvenlik: gerçek cevap ve funFact sadece reveal/finished fazında açılır
    if ((state.phase === 'reveal' || state.phase === 'finished') && state.revealData) {
      out.reveal = state.revealData;
    }

    return out;
  },
};

export function enrichClosestShotNicknames(
  pub: ClosestShotPublicState,
  getNickname: (id: string) => string
): ClosestShotPublicState {
  if (pub.reveal) {
    pub.reveal = {
      ...pub.reveal,
      entries: pub.reveal.entries.map((e) => ({
        ...e,
        nickname: getNickname(e.playerId),
      })),
    };
  }
  return pub;
}
