import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type ChaosDuelPublicState,
  type ChaosDuelSettings,
  type PendingModerationItem,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type PromptItem } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: ChaosDuelInternalState): ChaosDuelSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['chaos-duel'];
}

export interface ChaosDuelSubmissionInternal {
  submissionId: string;
  authorId: string;
  text: string;
  status: 'pending-mod' | 'approved' | 'rejected';
  modItemId?: string;
}

export interface ChaosDuelMatchupInternal {
  matchupId: string;
  prompt: string;
  playerIds: string[];
  submissions: Record<string, ChaosDuelSubmissionInternal>;
  orderedSubmissionIds: string[];
  votes: Record<string, string>; // voterPlayerId -> submissionId
}

export interface ChaosDuelInternalState {
  gameId: 'chaos-duel';
  phase: 'writing' | 'voting' | 'reveal' | 'finished';
  settings: ChaosDuelSettings;
  roundId: string;
  roundIndex: number;
  totalRounds: number;
  promptPool: PromptItem[];
  promptCursor: number;
  startedAt: number;
  endsAt: number | null;
  matchups: ChaosDuelMatchupInternal[];
  activeMatchupIndices: number[];
  currentMatchupCursor: number;
  participants: string[];
  lastReveal?: ChaosDuelPublicState['reveal'];
}

function buildMatchupsForRound(
  state: ChaosDuelInternalState,
  ctx: GameRuntimeContext
): ChaosDuelMatchupInternal[] {
  const playerIds = shuffleArray(ctx.activePlayers.map((p) => p.id));
  if (playerIds.length === 0) return [];

  const groups: string[][] = [];
  for (let i = 0; i < playerIds.length; i += 2) {
    if (i + 1 < playerIds.length) {
      groups.push([playerIds[i]!, playerIds[i + 1]!]);
    } else if (groups.length > 0) {
      groups[groups.length - 1]!.push(playerIds[i]!);
    } else {
      groups.push([playerIds[i]!]);
    }
  }

  return groups.map((group) => {
    const promptItem = state.promptPool[state.promptCursor % state.promptPool.length]!;
    state.promptCursor += 1;
    return {
      matchupId: `cdm-${crypto.randomUUID().slice(0, 8)}`,
      prompt: promptItem.prompt,
      playerIds: group,
      submissions: {},
      orderedSubmissionIds: [],
      votes: {},
    };
  });
}

function setupRound(
  state: ChaosDuelInternalState,
  ctx: GameRuntimeContext,
  roundIndex: number
): void {
  const settings = getSettings(state);
  state.phase = 'writing';
  state.roundIndex = roundIndex;
  state.roundId = `cd-${crypto.randomUUID().slice(0, 8)}`;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.writingDurationSec);
  state.matchups = buildMatchupsForRound(state, ctx);
  state.activeMatchupIndices = [];
  state.currentMatchupCursor = 0;
  state.lastReveal = undefined;
  for (const p of ctx.activePlayers) {
    if (!state.participants.includes(p.id)) {
      state.participants.push(p.id);
    }
  }
}

export const chaosDuelModule: GameModule<ChaosDuelInternalState> = {
  id: 'chaos-duel',
  meta: GAME_CATALOG['chaos-duel'],

  createInitialState(ctx, options) {
    const settings: ChaosDuelSettings =
      options?.settings && 'writingDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['chaos-duel'] };

    const pools = loadGameDataPools();
    const promptPool = shuffleArray(pools.chaosDuel);

    const state: ChaosDuelInternalState = {
      gameId: 'chaos-duel',
      phase: 'writing',
      settings,
      roundId: '',
      roundIndex: 0,
      totalRounds: settings.rounds,
      promptPool,
      promptCursor: 0,
      startedAt: ctx.now,
      endsAt: null,
      matchups: [],
      activeMatchupIndices: [],
      currentMatchupCursor: 0,
      participants: ctx.activePlayers.map((p) => p.id),
    };
    setupRound(state, ctx, 0);
    return state;
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'chaos-duel:submit') {
      if (state.phase !== 'writing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const matchup = state.matchups.find((m) => m.playerIds.includes(playerId));
      if (!matchup || matchup.submissions[playerId]) {
        return { accepted: false, silent: true };
      }

      const check = ctx.validateText(action.text, { minLength: 1, maxLength: 90 });
      if (!check.ok) {
        return { accepted: false, message: check.reasons[0] ?? 'Geçersiz cevap.' };
      }

      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      const submissionId = `cds-${crypto.randomUUID().slice(0, 8)}`;
      if (ctx.safeModeEnabled) {
        const modItemId = ctx.enqueueModeration({
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          gameId: 'chaos-duel',
          roundId: state.roundId,
          kind: 'chaos-duel-answer',
          text: check.sanitized,
        });
        matchup.submissions[playerId] = {
          submissionId,
          authorId: playerId,
          text: check.sanitized,
          status: 'pending-mod',
          modItemId,
        };
      } else {
        matchup.submissions[playerId] = {
          submissionId,
          authorId: playerId,
          text: check.sanitized,
          status: 'approved',
        };
      }

      return { accepted: true };
    }

    if (action.kind === 'chaos-duel:vote') {
      if (state.phase !== 'voting' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const mIdx = state.activeMatchupIndices[state.currentMatchupCursor];
      const matchup = mIdx !== undefined ? state.matchups[mIdx] : undefined;
      if (!matchup || matchup.matchupId !== action.matchupId) {
        return { accepted: false, silent: true };
      }
      if (matchup.playerIds.includes(playerId)) {
        return { accepted: false, message: 'Kendi eşleşmene oy veremezsin.' };
      }
      if (matchup.votes[playerId]) {
        return { accepted: false, silent: true };
      }
      if (!matchup.orderedSubmissionIds.includes(action.submissionId)) {
        return { accepted: false, silent: true };
      }

      matchup.votes[playerId] = action.submissionId;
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
    for (const matchup of state.matchups) {
      const sub = matchup.submissions[item.playerId];
      if (sub && sub.modItemId === item.id) {
        sub.status = decision === 'approve' ? 'approved' : 'rejected';
        break;
      }
    }
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'writing') {
      const allPlayerIds = state.matchups.flatMap((m) => m.playerIds);
      const everyoneSubmitted =
        settings.autoAdvanceOnAllDone &&
        allPlayerIds.length > 0 &&
        allPlayerIds.every((pid) => {
          const matchup = state.matchups.find((m) => m.playerIds.includes(pid));
          const sub = matchup?.submissions[pid];
          return sub && sub.status !== 'pending-mod';
        });
      const expired = state.endsAt !== null && ctx.now >= state.endsAt;

      if (everyoneSubmitted || expired) {
        transitionFromWriting(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'voting') {
      const mIdx = state.activeMatchupIndices[state.currentMatchupCursor];
      const matchup = mIdx !== undefined ? state.matchups[mIdx] : undefined;
      if (!matchup) {
        return advanceRoundOrFinish(ctx, state);
      }
      const eligibleVoters = ctx.activePlayers.filter((p) => !matchup.playerIds.includes(p.id));
      const everyoneVoted =
        settings.autoAdvanceOnAllDone &&
        eligibleVoters.length > 0 &&
        eligibleVoters.every((p) => Boolean(matchup.votes[p.id]));
      const expired = state.endsAt !== null && ctx.now >= state.endsAt;

      if (everyoneVoted || expired) {
        finalizeMatchupToReveal(ctx, state, matchup);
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
      transitionFromWriting(ctx, state);
      return true;
    }
    if (state.phase === 'voting') {
      const mIdx = state.activeMatchupIndices[state.currentMatchupCursor];
      const matchup = mIdx !== undefined ? state.matchups[mIdx] : undefined;
      if (!matchup) {
        return advanceRoundOrFinish(ctx, state);
      }
      finalizeMatchupToReveal(ctx, state, matchup);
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
      state.totalRounds = state.settings.rounds;
    }
  },

  wipeUserTexts(state) {
    for (const m of state.matchups) {
      m.submissions = {};
      m.orderedSubmissionIds = [];
    }
    state.lastReveal = undefined;
  },

  getPublicState(state, viewerPlayerId): ChaosDuelPublicState {
    const isRevealOrFinished = state.phase === 'reveal' || state.phase === 'finished';
    const myMatchup = viewerPlayerId
      ? state.matchups.find((m) => m.playerIds.includes(viewerPlayerId))
      : undefined;
    const mySub = viewerPlayerId && myMatchup ? myMatchup.submissions[viewerPlayerId] : undefined;

    const submittedPlayerIds: string[] = [];
    let pendingModerationCount = 0;
    for (const m of state.matchups) {
      for (const [pid, sub] of Object.entries(m.submissions)) {
        submittedPlayerIds.push(pid);
        if (sub.status === 'pending-mod') {
          pendingModerationCount += 1;
        }
      }
    }

    const activeIdx = state.activeMatchupIndices[state.currentMatchupCursor];
    const currentMatchupInternal =
      state.phase === 'voting' && activeIdx !== undefined ? state.matchups[activeIdx] : undefined;

    return {
      gameId: 'chaos-duel',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.totalRounds,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      myMatchupId: myMatchup?.matchupId ?? null,
      myPrompt: myMatchup?.prompt ?? null,
      mySubmissionStatus: mySub?.status ?? 'none',
      mySubmissionText: mySub?.text ?? null,
      submittedPlayerIds,
      pendingModerationCount,
      currentMatchup: currentMatchupInternal
        ? {
            matchupId: currentMatchupInternal.matchupId,
            index: state.currentMatchupCursor,
            total: state.activeMatchupIndices.length,
            prompt: currentMatchupInternal.prompt,
            isParticipant: Boolean(
              viewerPlayerId && currentMatchupInternal.playerIds.includes(viewerPlayerId)
            ),
            submissions: currentMatchupInternal.orderedSubmissionIds
              .map((sid) => {
                const sub = Object.values(currentMatchupInternal.submissions).find(
                  (s) => s.submissionId === sid
                );
                return sub ? { submissionId: sub.submissionId, text: sub.text } : null;
              })
              .filter((x): x is { submissionId: string; text: string } => x !== null),
            votedPlayerIds: Object.keys(currentMatchupInternal.votes),
            myVoteSubmissionId: viewerPlayerId
              ? currentMatchupInternal.votes[viewerPlayerId] ?? null
              : null,
          }
        : null,
      reveal: isRevealOrFinished ? state.lastReveal : undefined,
    };
  },
};

function transitionFromWriting(ctx: GameRuntimeContext, state: ChaosDuelInternalState): void {
  const settings = getSettings(state);
  ctx.clearModerationForRound(state.roundId);

  state.activeMatchupIndices = [];
  state.matchups.forEach((m, idx) => {
    const approvedSubs = Object.values(m.submissions).filter((s) => s.status === 'approved');
    if (approvedSubs.length > 0) {
      m.orderedSubmissionIds = shuffleArray(approvedSubs).map((s) => s.submissionId);
      state.activeMatchupIndices.push(idx);
    }
  });

  if (state.activeMatchupIndices.length === 0) {
    ctx.onRoundFinished(`chaos-duel-round-${state.roundIndex + 1}-empty`, []);
    advanceRoundOrFinish(ctx, state);
    return;
  }

  state.currentMatchupCursor = 0;
  state.phase = 'voting';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.votingDurationSec);
}

function finalizeMatchupToReveal(
  ctx: GameRuntimeContext,
  state: ChaosDuelInternalState,
  matchup: ChaosDuelMatchupInternal
): void {
  const settings = getSettings(state);
  const totalVotes = Object.keys(matchup.votes).length;

  const subs = matchup.orderedSubmissionIds
    .map((sid) => Object.values(matchup.submissions).find((s) => s.submissionId === sid))
    .filter((s): s is ChaosDuelSubmissionInternal => Boolean(s));

  const voteCounts = new Map<string, number>();
  for (const sub of subs) {
    voteCounts.set(sub.submissionId, 0);
  }
  for (const sid of Object.values(matchup.votes)) {
    voteCounts.set(sid, (voteCounts.get(sid) ?? 0) + 1);
  }

  let maxVotes = 0;
  for (const c of voteCounts.values()) {
    if (c > maxVotes) maxVotes = c;
  }
  const topIds =
    maxVotes > 0
      ? Array.from(voteCounts.entries())
          .filter(([, c]) => c === maxVotes)
          .map(([id]) => id)
      : [];

  let knockoutAwarded = false;
  const results = subs
    .map((sub) => {
      const votes = voteCounts.get(sub.submissionId) ?? 0;
      const ratio = totalVotes > 0 ? votes / totalVotes : 0;
      const percentage = totalVotes > 0 ? Math.round(ratio * 100) : 0;
      const isWinner = topIds.includes(sub.submissionId);
      const isKnockout = isWinner && topIds.length === 1 && ratio >= 0.75;
      let pointsAwarded = totalVotes > 0 ? Math.round(ratio * 200) : 50;
      if (isKnockout) {
        pointsAwarded += 75;
        knockoutAwarded = true;
      }
      ctx.awardPoints(sub.authorId, pointsAwarded, true);
      return {
        submissionId: sub.submissionId,
        authorId: sub.authorId,
        authorNickname: ctx.getPlayerNickname(sub.authorId),
        text: sub.text,
        votes,
        percentage,
        pointsAwarded,
        isWinner,
        isKnockout,
      };
    })
    .sort((a, b) => b.votes - a.votes);

  state.lastReveal = {
    matchupId: matchup.matchupId,
    prompt: matchup.prompt,
    totalVotes,
    knockoutAwarded,
    results,
  };

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);

  const roundParticipants = Array.from(
    new Set([...Object.keys(matchup.submissions), ...Object.keys(matchup.votes)])
  );
  ctx.onRoundFinished(
    `chaos-duel-round-${state.roundIndex + 1}-m-${state.currentMatchupCursor + 1}`,
    roundParticipants
  );
}

function advanceFromReveal(ctx: GameRuntimeContext, state: ChaosDuelInternalState): boolean {
  const settings = getSettings(state);
  if (state.currentMatchupCursor + 1 < state.activeMatchupIndices.length) {
    state.currentMatchupCursor += 1;
    state.phase = 'voting';
    state.startedAt = ctx.now;
    state.endsAt = computeEndsAt(ctx.now, settings.votingDurationSec);
    state.lastReveal = undefined;
    return true;
  }

  return advanceRoundOrFinish(ctx, state);
}

function advanceRoundOrFinish(ctx: GameRuntimeContext, state: ChaosDuelInternalState): boolean {
  if (state.roundIndex + 1 >= state.totalRounds) {
    state.phase = 'finished';
    state.endsAt = null;
    ctx.onGameFinished(state.participants);
    return true;
  }

  setupRound(state, ctx, state.roundIndex + 1);
  return true;
}
