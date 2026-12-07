import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type ManifestArenaCategory,
  type ManifestArenaPublicState,
  type ManifestArenaSettings,
} from '@yilbasi/shared';
import {
  filterManifestArenaByCategory,
  loadGameDataPools,
  shuffleArray,
  type ManifestArenaQuestion,
} from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: ManifestArenaInternalState): ManifestArenaSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['manifest-arena'];
}

export interface ManifestArenaSubmission {
  optionIndex: number;
  submittedAt: number;
  isCorrect?: boolean;
  pointsAwarded?: number;
}

export interface ManifestArenaInternalState {
  gameId: 'manifest-arena';
  phase: 'question' | 'reveal' | 'finished';
  category: ManifestArenaCategory;
  settings: ManifestArenaSettings;
  questions: ManifestArenaQuestion[];
  roundIndex: number;
  roundId: string;
  startedAt: number;
  endsAt: number | null;
  submissions: Record<string, ManifestArenaSubmission>;
  participants: string[];
  roundWinners: Array<{ playerId: string; nickname: string; points: number }>;
  optionCounts: number[];
}

export const manifestArenaModule: GameModule<ManifestArenaInternalState> = {
  id: 'manifest-arena',
  meta: GAME_CATALOG['manifest-arena'],

  createInitialState(ctx, options) {
    const baseSettings =
      options?.settings && 'questionDurationSec' in options.settings && 'category' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['manifest-arena'] };
    const category = options?.category ?? baseSettings.category;
    const settings: ManifestArenaSettings = { ...baseSettings, category };
    const pools = loadGameDataPools();
    const filtered = filterManifestArenaByCategory(pools.manifestArena, category);
    const selected = shuffleArray(filtered).slice(0, settings.rounds);

    return {
      gameId: 'manifest-arena',
      phase: 'question',
      category,
      settings,
      questions: selected,
      roundIndex: 0,
      roundId: `ma-${crypto.randomUUID().slice(0, 8)}`,
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.questionDurationSec),
      submissions: {},
      participants: ctx.activePlayers.map((p) => p.id),
      roundWinners: [],
      optionCounts: [0, 0, 0, 0],
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'manifest-arena:answer') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'question') {
      return { accepted: false, silent: true };
    }
    if (action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    // Race-condition koruması: aynı roundId için aynı oyuncudan ikinci cevabı sessizce reddet
    if (state.submissions[playerId]) {
      return { accepted: false, silent: true };
    }

    state.submissions[playerId] = {
      optionIndex: action.optionIndex,
      submittedAt: ctx.now,
    };
    if (!state.participants.includes(playerId)) {
      state.participants.push(playerId);
    }
    ctx.markPlayerAction(playerId);
    return { accepted: true };
  },

  handleModAction() {
    return { accepted: false, message: 'Bu aksiyon Bilgi Arenası için geçerli değil.' };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'question') {
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allAnswered =
        settings.autoAdvanceOnAllDone &&
        activeIds.length > 0 &&
        activeIds.every((id) => Boolean(state.submissions[id]));

      if (allAnswered || (state.endsAt !== null && ctx.now >= state.endsAt)) {
        revealCurrentRound(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'reveal' && state.endsAt !== null && ctx.now >= state.endsAt) {
      return advanceToNextRoundOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'question') {
      revealCurrentRound(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      return advanceToNextRoundOrFinish(ctx, state);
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
    if ('questionDurationSec' in settings && 'category' in settings) {
      state.settings = { ...settings };
      state.category = settings.category;
    }
  },

  wipeUserTexts() {
    // Manifest Arenası serbest metin girdisi almaz.
  },

  getPublicState(state, viewerPlayerId) {
    const q = state.questions[state.roundIndex] ?? state.questions[0]!;
    const mySub = viewerPlayerId ? state.submissions[viewerPlayerId] ?? null : null;

    const base: ManifestArenaPublicState = {
      gameId: 'manifest-arena',
      phase: state.phase,
      category: state.category,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.questions.length,
      question: {
        id: q.id,
        prompt: q.prompt,
        options: q.options,
        categoryLabel: q.categoryLabel,
      },
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.submissions),
      mySubmission: mySub
        ? {
            optionIndex: mySub.optionIndex,
            ...(state.phase !== 'question'
              ? {
                  pointsAwarded: mySub.pointsAwarded ?? 0,
                  isCorrect: mySub.isCorrect ?? false,
                }
              : {}),
          }
        : null,
    };

    // KRİTİK ANTI-CHEAT: Doğru cevap sadece tur bittikten sonra ('reveal' veya 'finished') eklenir.
    if (state.phase === 'reveal' || state.phase === 'finished') {
      base.reveal = {
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        optionCounts: state.optionCounts,
        roundWinners: state.roundWinners,
      };
    }

    return base;
  },
};

function revealCurrentRound(ctx: GameRuntimeContext, state: ManifestArenaInternalState): void {
  const question = state.questions[state.roundIndex]!;
  const counts = [0, 0, 0, 0];
  const winners: Array<{ playerId: string; nickname: string; points: number }> = [];
  const roundParticipants = Object.keys(state.submissions);

  for (const [playerId, sub] of Object.entries(state.submissions)) {
    counts[sub.optionIndex] = (counts[sub.optionIndex] ?? 0) + 1;
    const isCorrect = sub.optionIndex === question.correctIndex;
    sub.isCorrect = isCorrect;

    if (isCorrect) {
      let speedBonus = 0;
      if (state.endsAt !== null) {
        const totalMs = Math.max(1000, state.endsAt - state.startedAt);
        const remaining = Math.max(0, state.endsAt - sub.submittedAt);
        speedBonus = Math.round((50 * remaining) / totalMs);
      } else {
        const elapsed = Math.max(0, sub.submittedAt - state.startedAt);
        speedBonus = Math.round((50 * Math.max(0, 20_000 - elapsed)) / 20_000);
      }
      const total = 100 + speedBonus;
      sub.pointsAwarded = total;
      ctx.awardPoints(playerId, total, true);
      winners.push({
        playerId,
        nickname: ctx.getPlayerNickname(playerId),
        points: total,
      });
    } else {
      sub.pointsAwarded = 0;
      ctx.awardPoints(playerId, 0, true);
    }
  }

  winners.sort((a, b) => b.points - a.points);
  state.optionCounts = counts;
  state.roundWinners = winners;
  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);

  ctx.onRoundFinished(`manifest-arena-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceToNextRoundOrFinish(
  ctx: GameRuntimeContext,
  state: ManifestArenaInternalState
): boolean {
  if (state.roundIndex + 1 >= state.questions.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  state.phase = 'question';
  state.roundId = `ma-${crypto.randomUUID().slice(0, 8)}`;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).questionDurationSec);
  state.submissions = {};
  state.roundWinners = [];
  state.optionCounts = [0, 0, 0, 0];
  return true;
}
