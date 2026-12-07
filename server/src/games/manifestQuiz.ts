import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type ManifestQuizDifficulty,
  type ManifestQuizPublicState,
  type ManifestQuizSettings,
} from '@yilbasi/shared';
import {
  loadGameDataPools,
  selectManifestQuizQuestions,
  type ManifestQuizQuestion,
} from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

const BASE_POINTS_BY_DIFFICULTY: Record<ManifestQuizDifficulty, number> = {
  easy: 100,
  medium: 150,
  hard: 200,
};

export function getStreakMultiplier(streak: number): number {
  if (streak >= 5) return 1.5;
  if (streak >= 3) return 1.25;
  return 1;
}

function getSettings(state: ManifestQuizInternalState): ManifestQuizSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['manifest-quiz'];
}

export interface ManifestQuizSubmission {
  optionIndex: number;
  submittedAt: number;
  isCorrect?: boolean;
  basePoints?: number;
  speedBonus?: number;
  multiplier?: number;
  pointsAwarded?: number;
}

export interface ManifestQuizRoundWinner {
  playerId: string;
  nickname: string;
  points: number;
  streak: number;
  multiplier: number;
}

export interface ManifestQuizInternalState {
  gameId: 'manifest-quiz';
  phase: 'question' | 'reveal' | 'finished';
  settings: ManifestQuizSettings;
  questions: ManifestQuizQuestion[];
  roundIndex: number;
  roundId: string;
  startedAt: number;
  endsAt: number | null;
  submissions: Record<string, ManifestQuizSubmission>;
  streaks: Record<string, number>;
  participants: string[];
  roundWinners: ManifestQuizRoundWinner[];
  optionCounts: number[];
}

export const manifestQuizModule: GameModule<ManifestQuizInternalState> = {
  id: 'manifest-quiz',
  meta: GAME_CATALOG['manifest-quiz'],

  createInitialState(ctx, options) {
    const settings: ManifestQuizSettings =
      options?.settings && 'questionCount' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['manifest-quiz'] };

    const pools = loadGameDataPools();
    const selected = selectManifestQuizQuestions(
      pools.manifestQuiz,
      settings.questionCount,
      settings.orderMode
    );

    return {
      gameId: 'manifest-quiz',
      phase: 'question',
      settings,
      questions: selected,
      roundIndex: 0,
      roundId: `mq-${crypto.randomUUID().slice(0, 8)}`,
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.questionDurationSec),
      submissions: {},
      streaks: {},
      participants: ctx.activePlayers.map((p) => p.id),
      roundWinners: [],
      optionCounts: [0, 0, 0, 0],
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'manifest-quiz:answer') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'question') {
      return { accepted: false, silent: true };
    }
    if (action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    // Race-condition koruması: aynı soruda aynı oyuncudan ikinci cevabı sessizce reddet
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
    return { accepted: false, message: 'Bu aksiyon Manifest Quiz için geçerli değil.' };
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
    if ('questionCount' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts() {
    // Manifest Quiz serbest metin girdisi almaz.
  },

  getPublicState(state, viewerPlayerId) {
    const q = state.questions[state.roundIndex] ?? state.questions[0]!;
    const mySub = viewerPlayerId ? state.submissions[viewerPlayerId] ?? null : null;
    const myStreak = viewerPlayerId ? state.streaks[viewerPlayerId] ?? 0 : 0;

    const hotStreaks = Object.entries(state.streaks)
      .filter(([, streak]) => streak >= 3)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([playerId, streak]) => ({
        playerId,
        nickname: '',
        streak,
      }));

    const base: ManifestQuizPublicState = {
      gameId: 'manifest-quiz',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.questions.length,
      question: {
        id: q.id,
        difficulty: q.difficulty,
        category: q.category,
        question: q.question,
        options: q.options,
      },
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.submissions),
      myStreak,
      hotStreaks,
      mySubmission: mySub
        ? {
            optionIndex: mySub.optionIndex,
            ...(state.phase !== 'question'
              ? {
                  pointsAwarded: mySub.pointsAwarded ?? 0,
                  basePoints: mySub.basePoints ?? 0,
                  speedBonus: mySub.speedBonus ?? 0,
                  multiplier: mySub.multiplier ?? 1,
                  isCorrect: mySub.isCorrect ?? false,
                }
              : {}),
          }
        : null,
    };

    // KRİTİK ANTI-CHEAT: Doğru şık (correctIndex) ve funFact tur aktifken ASLA gönderilmez.
    if (state.phase === 'reveal' || state.phase === 'finished') {
      base.reveal = {
        correctIndex: q.correctIndex,
        funFact: q.funFact,
        optionCounts: state.optionCounts,
        totalAnswers: Object.keys(state.submissions).length,
        roundWinners: state.roundWinners,
      };
    }

    return base;
  },
};

export function enrichManifestQuizNicknames(
  state: ManifestQuizPublicState,
  getNickname: (playerId: string) => string
): ManifestQuizPublicState {
  if (state.hotStreaks.length === 0) return state;
  return {
    ...state,
    hotStreaks: state.hotStreaks.map((entry) => ({
      ...entry,
      nickname: getNickname(entry.playerId),
    })),
  };
}

function revealCurrentRound(ctx: GameRuntimeContext, state: ManifestQuizInternalState): void {
  const question = state.questions[state.roundIndex]!;
  const counts = [0, 0, 0, 0];
  const winners: ManifestQuizRoundWinner[] = [];
  const roundParticipants = Object.keys(state.submissions);

  // Cevap vermeyen aktif veya önceki serisi olan oyuncuların serisini sıfırla
  const knownPlayerIds = new Set([
    ...Object.keys(state.streaks),
    ...ctx.activePlayers.map((p) => p.id),
    ...roundParticipants,
  ]);
  for (const pid of knownPlayerIds) {
    if (!state.submissions[pid]) {
      state.streaks[pid] = 0;
    }
  }

  for (const [playerId, sub] of Object.entries(state.submissions)) {
    counts[sub.optionIndex] = (counts[sub.optionIndex] ?? 0) + 1;
    const isCorrect = sub.optionIndex === question.correctIndex;
    sub.isCorrect = isCorrect;

    if (isCorrect) {
      const nextStreak = (state.streaks[playerId] ?? 0) + 1;
      state.streaks[playerId] = nextStreak;
      const multiplier = getStreakMultiplier(nextStreak);

      const basePoints = BASE_POINTS_BY_DIFFICULTY[question.difficulty];
      let speedBonus = 0;
      if (state.endsAt !== null) {
        const totalMs = Math.max(1000, state.endsAt - state.startedAt);
        const remaining = Math.max(0, state.endsAt - sub.submittedAt);
        speedBonus = Math.round((50 * remaining) / totalMs);
      } else {
        const elapsed = Math.max(0, sub.submittedAt - state.startedAt);
        speedBonus = Math.round((50 * Math.max(0, 15_000 - elapsed)) / 15_000);
      }

      const total = Math.round((basePoints + speedBonus) * multiplier);
      sub.basePoints = basePoints;
      sub.speedBonus = speedBonus;
      sub.multiplier = multiplier;
      sub.pointsAwarded = total;

      ctx.awardPoints(playerId, total, true);
      winners.push({
        playerId,
        nickname: ctx.getPlayerNickname(playerId),
        points: total,
        streak: nextStreak,
        multiplier,
      });
    } else {
      state.streaks[playerId] = 0;
      sub.basePoints = 0;
      sub.speedBonus = 0;
      sub.multiplier = 1;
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

  ctx.onRoundFinished(`manifest-quiz-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceToNextRoundOrFinish(
  ctx: GameRuntimeContext,
  state: ManifestQuizInternalState
): boolean {
  if (state.roundIndex + 1 >= state.questions.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  state.phase = 'question';
  state.roundId = `mq-${crypto.randomUUID().slice(0, 8)}`;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).questionDurationSec);
  state.submissions = {};
  state.roundWinners = [];
  state.optionCounts = [0, 0, 0, 0];
  return true;
}
