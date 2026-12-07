import crypto from 'node:crypto';
import {
  GAME_CATALOG,
  type ManifestArenaCategory,
  type ManifestArenaPublicState,
} from '@yilbasi/shared';
import {
  filterManifestArenaByCategory,
  loadGameDataPools,
  shuffleArray,
  type ManifestArenaQuestion,
} from '../data/loader.js';
import type { GameModule, GameRuntimeContext } from './GameModule.js';

const QUESTION_DURATION_MS = 15_000;
const REVEAL_DURATION_MS = 5_000;
const ROUNDS_PER_MATCH = 5;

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
  questions: ManifestArenaQuestion[];
  roundIndex: number;
  roundId: string;
  startedAt: number;
  endsAt: number;
  submissions: Record<string, ManifestArenaSubmission>;
  participants: string[];
  roundWinners: Array<{ playerId: string; nickname: string; points: number }>;
  optionCounts: number[];
}

export const manifestArenaModule: GameModule<ManifestArenaInternalState> = {
  id: 'manifest-arena',
  meta: GAME_CATALOG['manifest-arena'],

  createInitialState(ctx, options) {
    const category = options?.category ?? 'mixed';
    const pools = loadGameDataPools();
    const filtered = filterManifestArenaByCategory(pools.manifestArena, category);
    const selected = shuffleArray(filtered).slice(0, ROUNDS_PER_MATCH);

    return {
      gameId: 'manifest-arena',
      phase: 'question',
      category,
      questions: selected,
      roundIndex: 0,
      roundId: `ma-${crypto.randomUUID().slice(0, 8)}`,
      startedAt: ctx.now,
      endsAt: ctx.now + QUESTION_DURATION_MS,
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
    return { accepted: false, message: 'Bu aksiyon Manifest Arenası için geçerli değil.' };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;

    if (state.phase === 'question') {
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allAnswered =
        activeIds.length > 0 && activeIds.every((id) => Boolean(state.submissions[id]));

      if (ctx.now >= state.endsAt || allAnswered) {
        revealCurrentRound(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'reveal' && ctx.now >= state.endsAt) {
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
    state.startedAt += pausedDurationMs;
    state.endsAt += pausedDurationMs;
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
      const remaining = Math.max(0, state.endsAt - sub.submittedAt);
      const speedBonus = Math.round((50 * remaining) / QUESTION_DURATION_MS);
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
  state.endsAt = ctx.now + REVEAL_DURATION_MS;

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
  state.endsAt = ctx.now + QUESTION_DURATION_MS;
  state.submissions = {};
  state.roundWinners = [];
  state.optionCounts = [0, 0, 0, 0];
  return true;
}
