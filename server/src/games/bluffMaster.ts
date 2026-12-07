import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type BluffMasterPublicState,
  type BluffMasterSettings,
  type PendingModerationItem,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type BluffMasterItem } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: BluffMasterInternalState): BluffMasterSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['bluff-master'];
}

function normalizeText(raw: string): string {
  return raw
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
    }
  }
  return dp[m]![n]!;
}

function isTooCloseToAnswer(lie: string, answer: string): boolean {
  const normLie = normalizeText(lie);
  const normAns = normalizeText(answer);
  if (!normLie || !normAns) return false;
  if (normLie === normAns) return true;
  if (normLie.length >= 4 && normAns.length >= 4) {
    if (normLie.includes(normAns) || normAns.includes(normLie)) {
      return true;
    }
  }
  if (normAns.length >= 5 && levenshtein(normLie, normAns) <= 2) {
    return true;
  }
  return false;
}

export interface BluffMasterLieEntry {
  playerId: string;
  text: string;
  status: 'pending-mod' | 'approved' | 'rejected';
  modItemId?: string;
}

export interface BluffMasterChoiceInternal {
  choiceId: string;
  text: string;
  isTruth: boolean;
  authorId: string | null;
}

export interface BluffMasterInternalState {
  gameId: 'bluff-master';
  phase: 'writing' | 'voting' | 'reveal' | 'finished';
  settings: BluffMasterSettings;
  roundId: string;
  roundIndex: number;
  totalRounds: number;
  questions: BluffMasterItem[];
  startedAt: number;
  endsAt: number | null;
  liesByPlayer: Record<string, BluffMasterLieEntry>;
  preBonusPlayerIds: string[];
  choices: BluffMasterChoiceInternal[];
  votes: Record<string, string>; // voterPlayerId -> choiceId
  participants: string[];
  lastReveal?: BluffMasterPublicState['reveal'];
}

function setupRound(
  state: BluffMasterInternalState,
  ctx: GameRuntimeContext,
  roundIndex: number
): void {
  const settings = getSettings(state);
  state.phase = 'writing';
  state.roundIndex = roundIndex;
  state.roundId = `bm-${crypto.randomUUID().slice(0, 8)}`;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.writingDurationSec);
  state.liesByPlayer = {};
  state.preBonusPlayerIds = [];
  state.choices = [];
  state.votes = {};
  state.lastReveal = undefined;
}

export const bluffMasterModule: GameModule<BluffMasterInternalState> = {
  id: 'bluff-master',
  meta: GAME_CATALOG['bluff-master'],

  createInitialState(ctx, options) {
    const settings: BluffMasterSettings =
      options?.settings && 'writingDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['bluff-master'] };

    const pools = loadGameDataPools();
    const totalRounds = Math.min(settings.rounds, pools.bluffMaster.length);
    const questions = shuffleArray(pools.bluffMaster).slice(0, totalRounds);

    const state: BluffMasterInternalState = {
      gameId: 'bluff-master',
      phase: 'writing',
      settings,
      roundId: '',
      roundIndex: 0,
      totalRounds,
      questions,
      startedAt: ctx.now,
      endsAt: null,
      liesByPlayer: {},
      preBonusPlayerIds: [],
      choices: [],
      votes: {},
      participants: ctx.activePlayers.map((p) => p.id),
    };
    setupRound(state, ctx, 0);
    return state;
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'bluff-master:lie') {
      if (state.phase !== 'writing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (state.liesByPlayer[playerId]) {
        return { accepted: false, silent: true };
      }

      const check = ctx.validateText(action.text, { minLength: 1, maxLength: 50 });
      if (!check.ok) {
        return { accepted: false, message: check.reasons[0] ?? 'Geçersiz yalan.' };
      }

      const question = state.questions[state.roundIndex];
      if (question && isTooCloseToAnswer(check.sanitized, question.answer)) {
        if (!state.preBonusPlayerIds.includes(playerId)) {
          state.preBonusPlayerIds.push(playerId);
          ctx.awardPoints(playerId, 30, true);
        }
        ctx.markPlayerAction(playerId);
        return {
          accepted: false,
          message: 'Çok yaklaştın! Başka bir yalan yaz (+30 ön bonus kaydedildi)',
        };
      }

      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      if (ctx.safeModeEnabled) {
        const modItemId = ctx.enqueueModeration({
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          gameId: 'bluff-master',
          roundId: state.roundId,
          kind: 'bluff-master-lie',
          text: check.sanitized,
        });
        state.liesByPlayer[playerId] = {
          playerId,
          text: check.sanitized,
          status: 'pending-mod',
          modItemId,
        };
      } else {
        state.liesByPlayer[playerId] = {
          playerId,
          text: check.sanitized,
          status: 'approved',
        };
      }

      return { accepted: true };
    }

    if (action.kind === 'bluff-master:vote') {
      if (state.phase !== 'voting' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (state.votes[playerId]) {
        return { accepted: false, silent: true };
      }
      const choice = state.choices.find((c) => c.choiceId === action.choiceId);
      if (!choice) {
        return { accepted: false, silent: true };
      }
      if (choice.authorId === playerId) {
        return { accepted: false, message: 'Kendi yazdığın şıkka oy veremezsin.' };
      }

      state.votes[playerId] = choice.choiceId;
      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
  },

  handleModAction() {
    return { accepted: false, message: 'Geçersiz moderatör aksiyonu.' };
  },

  onModerateItem(_ctx, state, item: PendingModerationItem, decision) {
    const entry = state.liesByPlayer[item.playerId];
    if (!entry || entry.modItemId !== item.id) return;
    entry.status = decision === 'approve' ? 'approved' : 'rejected';
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'writing') {
      const everyoneSubmitted =
        settings.autoAdvanceOnAllDone &&
        ctx.activePlayers.length > 0 &&
        ctx.activePlayers.every((p) => {
          const entry = state.liesByPlayer[p.id];
          return entry && entry.status !== 'pending-mod';
        });
      const expired = state.endsAt !== null && ctx.now >= state.endsAt;

      if (everyoneSubmitted || expired) {
        transitionToVoting(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'voting') {
      const everyoneVoted =
        settings.autoAdvanceOnAllDone &&
        ctx.activePlayers.length > 0 &&
        ctx.activePlayers.every((p) => Boolean(state.votes[p.id]));
      const expired = state.endsAt !== null && ctx.now >= state.endsAt;

      if (everyoneVoted || expired) {
        finalizeVotingToReveal(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'reveal') {
      if (state.endsAt !== null && ctx.now >= state.endsAt) {
        return advanceFromReveal(ctx, state);
      }
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'writing') {
      transitionToVoting(ctx, state);
      return true;
    }
    if (state.phase === 'voting') {
      finalizeVotingToReveal(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      return advanceFromReveal(ctx, state);
    }
    return false;
  },

  adjustTimersForPause(state, pausedDurationMs) {
    adjustSimplePhaseTimers(state, pausedDurationMs);
  },

  adjustActiveTimer(state, now, opts) {
    if (state.phase === 'finished') return false;
    const res = applyTimerAdjustment(state.endsAt, now, opts);
    if (!res.changed) return false;
    state.endsAt = res.nextEndsAt;
    return true;
  },

  updateSettings(state, rawSettings) {
    if ('writingDurationSec' in rawSettings) {
      state.settings = { ...rawSettings };
      state.totalRounds = Math.min(state.settings.rounds, state.questions.length);
    }
  },

  wipeUserTexts(state) {
    state.liesByPlayer = {};
    state.choices = [];
    state.lastReveal = undefined;
  },

  getPublicState(state, viewerPlayerId): BluffMasterPublicState {
    const question = state.questions[state.roundIndex];
    const myEntry = viewerPlayerId ? state.liesByPlayer[viewerPlayerId] : undefined;
    const isRevealOrFinished = state.phase === 'reveal' || state.phase === 'finished';

    const pendingModerationCount = Object.values(state.liesByPlayer).filter(
      (l) => l.status === 'pending-mod'
    ).length;

    return {
      gameId: 'bluff-master',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.totalRounds,
      prompt: question?.prompt ?? '',
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.liesByPlayer),
      pendingModerationCount,
      myLieStatus: myEntry?.status ?? 'none',
      myLieText: myEntry?.text ?? null,
      gotPreBonus: Boolean(viewerPlayerId && state.preBonusPlayerIds.includes(viewerPlayerId)),
      choices:
        state.phase === 'voting'
          ? state.choices.map((c) => ({
              choiceId: c.choiceId,
              text: c.text,
              isMine: Boolean(viewerPlayerId && c.authorId === viewerPlayerId),
            }))
          : [],
      votedPlayerIds: Object.keys(state.votes),
      myVoteChoiceId: viewerPlayerId ? state.votes[viewerPlayerId] ?? null : null,
      reveal: isRevealOrFinished ? state.lastReveal : undefined,
    };
  },
};

function transitionToVoting(ctx: GameRuntimeContext, state: BluffMasterInternalState): void {
  const settings = getSettings(state);
  const question = state.questions[state.roundIndex]!;
  ctx.clearModerationForRound(state.roundId);

  const lieChoices: BluffMasterChoiceInternal[] = Object.values(state.liesByPlayer)
    .filter((l) => l.status === 'approved')
    .map((l) => ({
      choiceId: `bmc-${crypto.randomUUID().slice(0, 8)}`,
      text: l.text,
      isTruth: false,
      authorId: l.playerId,
    }));

  const truthChoice: BluffMasterChoiceInternal = {
    choiceId: `bmc-${crypto.randomUUID().slice(0, 8)}`,
    text: question.answer,
    isTruth: true,
    authorId: null,
  };

  state.choices = shuffleArray([...lieChoices, truthChoice]);
  state.phase = 'voting';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.votingDurationSec);
}

function finalizeVotingToReveal(ctx: GameRuntimeContext, state: BluffMasterInternalState): void {
  const settings = getSettings(state);
  const question = state.questions[state.roundIndex]!;
  const roundPoints = new Map<string, number>();

  const addRoundPoints = (playerId: string, delta: number) => {
    ctx.awardPoints(playerId, delta, true);
    roundPoints.set(playerId, (roundPoints.get(playerId) ?? 0) + delta);
  };

  const revealChoices = state.choices.map((choice) => {
    const voters = Object.entries(state.votes)
      .filter(([, votedChoiceId]) => votedChoiceId === choice.choiceId)
      .map(([voterId]) => voterId);

    if (choice.isTruth) {
      for (const voterId of voters) {
        addRoundPoints(voterId, 150);
      }
    } else if (choice.authorId && voters.length > 0) {
      addRoundPoints(choice.authorId, voters.length * 100);
    }

    return {
      choiceId: choice.choiceId,
      text: choice.text,
      isTruth: choice.isTruth,
      authorId: choice.authorId,
      authorNickname: choice.authorId ? ctx.getPlayerNickname(choice.authorId) : null,
      fooledPlayers: voters.map((playerId) => ({
        playerId,
        nickname: ctx.getPlayerNickname(playerId),
      })),
    };
  });

  const roundWinners = Array.from(roundPoints.entries())
    .map(([playerId, points]) => ({
      playerId,
      nickname: ctx.getPlayerNickname(playerId),
      points,
    }))
    .sort((a, b) => b.points - a.points);

  state.lastReveal = {
    realAnswer: question.answer,
    funFact: question.funFact,
    choices: revealChoices,
    roundWinners,
  };

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);

  const roundParticipants = Array.from(
    new Set([
      ...Object.keys(state.liesByPlayer),
      ...Object.keys(state.votes),
      ...state.preBonusPlayerIds,
    ])
  );
  ctx.onRoundFinished(`bluff-master-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceFromReveal(ctx: GameRuntimeContext, state: BluffMasterInternalState): boolean {
  if (state.roundIndex + 1 >= state.totalRounds) {
    state.phase = 'finished';
    state.endsAt = null;
    ctx.onGameFinished(state.participants);
    return true;
  }

  setupRound(state, ctx, state.roundIndex + 1);
  return true;
}
