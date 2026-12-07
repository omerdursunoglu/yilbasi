import crypto from 'node:crypto';
import { GAME_CATALOG, type WhoAmongUsPublicState } from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type PromptItem } from '../data/loader.js';
import type { GameModule, GameRuntimeContext } from './GameModule.js';

const VOTING_DURATION_MS = 20_000;
const REVEAL_DURATION_MS = 6_000;
const ROUNDS_PER_MATCH = 5;

export interface WhoAmongUsInternalState {
  gameId: 'who-among-us';
  phase: 'voting' | 'reveal' | 'finished';
  prompts: PromptItem[];
  roundIndex: number;
  roundId: string;
  candidateIds: string[];
  startedAt: number;
  endsAt: number;
  votes: Record<string, string>; // voterId -> candidateId
  participants: string[];
  revealData?: WhoAmongUsPublicState['reveal'];
}

export const whoAmongUsModule: GameModule<WhoAmongUsInternalState> = {
  id: 'who-among-us',
  meta: GAME_CATALOG['who-among-us'],

  createInitialState(ctx) {
    const pools = loadGameDataPools();
    const prompts = shuffleArray(pools.whoAmongUs).slice(0, ROUNDS_PER_MATCH);
    const candidateIds = ctx.activePlayers.map((p) => p.id);

    return {
      gameId: 'who-among-us',
      phase: 'voting',
      prompts,
      roundIndex: 0,
      roundId: `wau-${crypto.randomUUID().slice(0, 8)}`,
      candidateIds,
      startedAt: ctx.now,
      endsAt: ctx.now + VOTING_DURATION_MS,
      votes: {},
      participants: [...candidateIds],
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'who-among-us:vote') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'voting' || action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    // Race-condition koruması: aynı roundId için tek oy hakkı
    if (state.votes[playerId]) {
      return { accepted: false, silent: true };
    }
    if (!state.candidateIds.includes(action.candidateId)) {
      return { accepted: false, message: 'Seçilen oyuncu bu turda aday değil.' };
    }

    state.votes[playerId] = action.candidateId;
    if (!state.participants.includes(playerId)) {
      state.participants.push(playerId);
    }
    ctx.markPlayerAction(playerId);
    return { accepted: true };
  },

  handleModAction() {
    return { accepted: false, message: 'Geçersiz moderatör işlemi.' };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;

    if (state.phase === 'voting') {
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allVoted = activeIds.length > 0 && activeIds.every((id) => Boolean(state.votes[id]));
      if (ctx.now >= state.endsAt || allVoted) {
        revealWhoAmongUsRound(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'reveal' && ctx.now >= state.endsAt) {
      return nextRoundOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'voting') {
      revealWhoAmongUsRound(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      return nextRoundOrFinish(ctx, state);
    }
    return false;
  },

  adjustTimersForPause(state, pausedDurationMs) {
    state.startedAt += pausedDurationMs;
    state.endsAt += pausedDurationMs;
  },

  wipeUserTexts() {
    // Serbest metin yok.
  },

  getPublicState(state, viewerPlayerId) {
    const promptItem = state.prompts[state.roundIndex] ?? state.prompts[0]!;
    const out: WhoAmongUsPublicState = {
      gameId: 'who-among-us',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.prompts.length,
      prompt: promptItem.prompt,
      candidates: state.candidateIds.map((id) => ({ id, nickname: id })),
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      votedPlayerIds: Object.keys(state.votes),
      myVoteTargetId: viewerPlayerId ? state.votes[viewerPlayerId] ?? null : null,
    };

    if ((state.phase === 'reveal' || state.phase === 'finished') && state.revealData) {
      out.reveal = state.revealData;
    }

    return out;
  },
};

export function enrichWhoAmongUsNicknames(
  pub: WhoAmongUsPublicState,
  getNickname: (id: string) => string
): WhoAmongUsPublicState {
  pub.candidates = pub.candidates
    .map((c) => ({ id: c.id, nickname: getNickname(c.id) }))
    .sort((a, b) => a.nickname.localeCompare(b.nickname, 'tr'));
  return pub;
}

function revealWhoAmongUsRound(ctx: GameRuntimeContext, state: WhoAmongUsInternalState): void {
  const counts = new Map<string, number>();
  for (const cid of state.candidateIds) {
    counts.set(cid, 0);
  }

  const voteEntries = Object.entries(state.votes);
  for (const [, targetId] of voteEntries) {
    counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  }

  let maxVotes = 0;
  for (const v of counts.values()) {
    if (v > maxVotes) maxVotes = v;
  }

  const winningCandidateIds =
    maxVotes > 0
      ? Array.from(counts.entries())
          .filter(([, v]) => v === maxVotes)
          .map(([id]) => id)
      : [];

  const winners: Array<{ playerId: string; nickname: string; points: number }> = [];
  const roundParticipants = voteEntries.map(([voterId]) => voterId);

  for (const [voterId, targetId] of voteEntries) {
    if (winningCandidateIds.includes(targetId)) {
      ctx.awardPoints(voterId, 100, true);
      winners.push({
        playerId: voterId,
        nickname: ctx.getPlayerNickname(voterId),
        points: 100,
      });
    } else {
      ctx.awardPoints(voterId, 15, true);
    }
  }

  const totalVotes = Math.max(1, voteEntries.length);
  const tally = Array.from(counts.entries())
    .map(([candidateId, votes]) => ({
      candidateId,
      nickname: ctx.getPlayerNickname(candidateId),
      votes,
      percentage: Math.round((votes / totalVotes) * 100),
    }))
    .sort((a, b) => b.votes - a.votes);

  state.revealData = {
    winningCandidateIds,
    tally,
    winners,
  };

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = ctx.now + REVEAL_DURATION_MS;
  ctx.onRoundFinished(`who-among-us-round-${state.roundIndex + 1}`, roundParticipants);
}

function nextRoundOrFinish(
  ctx: GameRuntimeContext,
  state: WhoAmongUsInternalState
): boolean {
  if (state.roundIndex + 1 >= state.prompts.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  state.phase = 'voting';
  state.roundId = `wau-${crypto.randomUUID().slice(0, 8)}`;
  state.candidateIds = ctx.activePlayers.map((p) => p.id);
  state.votes = {};
  state.revealData = undefined;
  state.startedAt = ctx.now;
  state.endsAt = ctx.now + VOTING_DURATION_MS;
  return true;
}
