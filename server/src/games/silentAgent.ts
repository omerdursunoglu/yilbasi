import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type PendingModerationItem,
  type SilentAgentPublicState,
  type SilentAgentSettings,
  type SilentAgentTag,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type SilentAgentPair } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: SilentAgentInternalState): SilentAgentSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['silent-agent'];
}

function normalizeWord(word: string): string {
  return word.trim().toLocaleLowerCase('tr-TR');
}

export interface SilentAgentClueEntry {
  playerId: string;
  text: string;
  status: 'pending-mod' | 'approved' | 'rejected';
  modItemId?: string;
}

export interface SilentAgentInternalState {
  gameId: 'silent-agent';
  phase: 'clue' | 'voting' | 'reveal' | 'finished';
  settings: SilentAgentSettings;
  roundId: string;
  roundIndex: number;
  totalRounds: number;
  pairs: SilentAgentPair[];
  agentIds: string[];
  startedAt: number;
  endsAt: number | null;
  cluesByPlayer: Record<string, SilentAgentClueEntry>;
  tagsByTarget: Record<string, Record<string, SilentAgentTag>>;
  votes: Record<string, string>; // voterPlayerId -> targetPlayerId
  participants: string[];
  lastReveal?: SilentAgentPublicState['reveal'];
}

function pickAgentsForRound(ctx: GameRuntimeContext): string[] {
  const playerIds = ctx.activePlayers.map((p) => p.id);
  if (playerIds.length === 0) return [];
  const agentCount = playerIds.length >= 8 ? 2 : 1;
  return shuffleArray(playerIds).slice(0, agentCount);
}

function setupRound(
  state: SilentAgentInternalState,
  ctx: GameRuntimeContext,
  roundIndex: number
): void {
  const settings = getSettings(state);
  state.phase = 'clue';
  state.roundIndex = roundIndex;
  state.roundId = `sa-${crypto.randomUUID().slice(0, 8)}`;
  state.agentIds = pickAgentsForRound(ctx);
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.clueDurationSec);
  state.cluesByPlayer = {};
  state.tagsByTarget = {};
  state.votes = {};
  state.lastReveal = undefined;
  for (const p of ctx.activePlayers) {
    if (!state.participants.includes(p.id)) {
      state.participants.push(p.id);
    }
  }
}

export const silentAgentModule: GameModule<SilentAgentInternalState> = {
  id: 'silent-agent',
  meta: GAME_CATALOG['silent-agent'],

  createInitialState(ctx, options) {
    const settings: SilentAgentSettings =
      options?.settings && 'secretMode' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['silent-agent'] };

    const pools = loadGameDataPools();
    const totalRounds = Math.min(settings.rounds, pools.silentAgent.length);
    const pairs = shuffleArray(pools.silentAgent).slice(0, totalRounds);

    const state: SilentAgentInternalState = {
      gameId: 'silent-agent',
      phase: 'clue',
      settings,
      roundId: '',
      roundIndex: 0,
      totalRounds,
      pairs,
      agentIds: [],
      startedAt: ctx.now,
      endsAt: null,
      cluesByPlayer: {},
      tagsByTarget: {},
      votes: {},
      participants: ctx.activePlayers.map((p) => p.id),
    };
    setupRound(state, ctx, 0);
    return state;
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'silent-agent:clue') {
      if (state.phase !== 'clue' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (state.cluesByPlayer[playerId]) {
        return { accepted: false, silent: true };
      }

      const check = ctx.validateText(action.text, { minLength: 1, maxLength: 20 });
      if (!check.ok) {
        return { accepted: false, message: check.reasons[0] ?? 'Geçersiz ipucu.' };
      }

      if (/\s/.test(check.sanitized)) {
        return { accepted: false, message: 'İpucu tek kelime olmalı (boşluk içeremez).' };
      }

      const pair = state.pairs[state.roundIndex];
      const normClue = normalizeWord(check.sanitized);
      if (pair) {
        const isAgent = state.agentIds.includes(playerId);
        const ownWord = isAgent ? pair.agentWord : pair.mainWord;
        if (normClue === normalizeWord(pair.mainWord) || normClue === normalizeWord(ownWord)) {
          return {
            accepted: false,
            message: 'Gizli kelimenin kendisini ipucu olarak yazamazsın!',
          };
        }
      }

      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      if (ctx.safeModeEnabled) {
        const modItemId = ctx.enqueueModeration({
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          gameId: 'silent-agent',
          roundId: state.roundId,
          kind: 'silent-agent-clue',
          text: check.sanitized,
        });
        state.cluesByPlayer[playerId] = {
          playerId,
          text: check.sanitized,
          status: 'pending-mod',
          modItemId,
        };
      } else {
        state.cluesByPlayer[playerId] = {
          playerId,
          text: check.sanitized,
          status: 'approved',
        };
      }

      return { accepted: true };
    }

    if (action.kind === 'silent-agent:tag') {
      if (state.phase !== 'voting' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const targetClue = state.cluesByPlayer[action.targetPlayerId];
      if (!targetClue || targetClue.status !== 'approved') {
        return { accepted: false, silent: true };
      }
      if (!state.tagsByTarget[action.targetPlayerId]) {
        state.tagsByTarget[action.targetPlayerId] = {};
      }
      state.tagsByTarget[action.targetPlayerId]![playerId] = action.tag;
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    if (action.kind === 'silent-agent:vote') {
      if (state.phase !== 'voting' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (state.votes[playerId]) {
        return { accepted: false, silent: true };
      }
      if (action.targetId === playerId) {
        return { accepted: false, message: 'Kendine oy veremezsin.' };
      }
      if (!state.participants.includes(action.targetId) && !state.cluesByPlayer[action.targetId]) {
        return { accepted: false, silent: true };
      }

      state.votes[playerId] = action.targetId;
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
    const entry = state.cluesByPlayer[item.playerId];
    if (!entry || entry.modItemId !== item.id) return;
    entry.status = decision === 'approve' ? 'approved' : 'rejected';
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'clue') {
      const everyoneSubmitted =
        settings.autoAdvanceOnAllDone &&
        ctx.activePlayers.length > 0 &&
        ctx.activePlayers.every((p) => {
          const entry = state.cluesByPlayer[p.id];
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
    if (state.phase === 'clue') {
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
    if ('secretMode' in rawSettings) {
      state.settings = { ...rawSettings };
      state.totalRounds = Math.min(state.settings.rounds, state.pairs.length);
    }
  },

  wipeUserTexts(state) {
    state.cluesByPlayer = {};
    state.tagsByTarget = {};
    state.lastReveal = undefined;
  },

  getPublicState(state, viewerPlayerId): SilentAgentPublicState {
    const settings = getSettings(state);
    const pair = state.pairs[state.roundIndex];
    const isRevealOrFinished = state.phase === 'reveal' || state.phase === 'finished';

    const myEntry = viewerPlayerId ? state.cluesByPlayer[viewerPlayerId] : undefined;
    const isKnownPlayer = Boolean(
      viewerPlayerId &&
        (state.participants.includes(viewerPlayerId) || Boolean(myEntry))
    );

    let myWord: string | null = null;
    if (pair && viewerPlayerId && isKnownPlayer) {
      myWord = state.agentIds.includes(viewerPlayerId) ? pair.agentWord : pair.mainWord;
    }

    let myIsAgent: boolean | null = null;
    if (viewerPlayerId && isKnownPlayer) {
      if (isRevealOrFinished || settings.secretMode) {
        myIsAgent = state.agentIds.includes(viewerPlayerId);
      }
    }

    const cards =
      state.phase === 'voting' || isRevealOrFinished
        ? Object.values(state.cluesByPlayer)
            .filter((c) => c.status === 'approved')
            .map((c) => {
              const targetTags = state.tagsByTarget[c.playerId] ?? {};
              const tagCounts: Record<SilentAgentTag, number> = {
                'too-general': 0,
                'super-suspicious': 0,
                'definitely-innocent': 0,
              };
              for (const tag of Object.values(targetTags)) {
                tagCounts[tag] += 1;
              }
              return {
                playerId: c.playerId,
                nickname: c.playerId,
                clue: c.text,
                tagCounts,
                myTag: viewerPlayerId ? targetTags[viewerPlayerId] ?? null : null,
              };
            })
        : [];

    const pendingModerationCount = Object.values(state.cluesByPlayer).filter(
      (c) => c.status === 'pending-mod'
    ).length;

    return {
      gameId: 'silent-agent',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.totalRounds,
      secretMode: settings.secretMode,
      myWord,
      myIsAgent,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.cluesByPlayer),
      pendingModerationCount,
      myClueStatus: myEntry?.status ?? 'none',
      myClueText: myEntry?.text ?? null,
      cards,
      votedPlayerIds: Object.keys(state.votes),
      myVoteTargetId: viewerPlayerId ? state.votes[viewerPlayerId] ?? null : null,
      reveal: isRevealOrFinished ? state.lastReveal : undefined,
    };
  },
};

function transitionToVoting(ctx: GameRuntimeContext, state: SilentAgentInternalState): void {
  const settings = getSettings(state);
  ctx.clearModerationForRound(state.roundId);
  state.phase = 'voting';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.voteDurationSec);
}

function finalizeVotingToReveal(ctx: GameRuntimeContext, state: SilentAgentInternalState): void {
  const settings = getSettings(state);
  const pair = state.pairs[state.roundIndex]!;

  const candidateIds = Array.from(
    new Set([
      ...state.participants,
      ...Object.keys(state.cluesByPlayer),
      ...Object.values(state.votes),
    ])
  );

  const voteCounts = new Map<string, number>();
  for (const id of candidateIds) {
    voteCounts.set(id, 0);
  }
  for (const targetId of Object.values(state.votes)) {
    voteCounts.set(targetId, (voteCounts.get(targetId) ?? 0) + 1);
  }

  let maxVotes = 0;
  for (const count of voteCounts.values()) {
    if (count > maxVotes) maxVotes = count;
  }

  const topVotedIds =
    maxVotes > 0
      ? Array.from(voteCounts.entries())
          .filter(([, count]) => count === maxVotes)
          .map(([id]) => id)
      : [];

  const caughtAgentIds = state.agentIds.filter((id) => topVotedIds.includes(id));
  const caughtSet = new Set(caughtAgentIds);
  const agentSet = new Set(state.agentIds);

  const winners: Array<{
    playerId: string;
    nickname: string;
    points: number;
    role: 'innocent' | 'agent';
  }> = [];

  for (const [voterId, targetId] of Object.entries(state.votes)) {
    if (!agentSet.has(voterId) && caughtSet.has(targetId)) {
      ctx.awardPoints(voterId, 150, true);
      winners.push({
        playerId: voterId,
        nickname: ctx.getPlayerNickname(voterId),
        points: 150,
        role: 'innocent',
      });
    }
  }

  for (const agentId of state.agentIds) {
    if (!caughtSet.has(agentId)) {
      ctx.awardPoints(agentId, 250, true);
      winners.push({
        playerId: agentId,
        nickname: ctx.getPlayerNickname(agentId),
        points: 250,
        role: 'agent',
      });
    }
  }

  const voteTally = Array.from(voteCounts.entries())
    .map(([playerId, votes]) => ({
      playerId,
      nickname: ctx.getPlayerNickname(playerId),
      votes,
      isAgent: agentSet.has(playerId),
    }))
    .sort((a, b) => b.votes - a.votes);

  state.lastReveal = {
    mainWord: pair.mainWord,
    agentWord: pair.agentWord,
    agentIds: [...state.agentIds],
    agentNicknames: state.agentIds.map((id) => ctx.getPlayerNickname(id)),
    caughtAgentIds,
    voteTally,
    winners,
  };

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);

  const roundParticipants = Array.from(
    new Set([...Object.keys(state.cluesByPlayer), ...Object.keys(state.votes)])
  );
  ctx.onRoundFinished(`silent-agent-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceFromReveal(ctx: GameRuntimeContext, state: SilentAgentInternalState): boolean {
  if (state.roundIndex + 1 >= state.totalRounds) {
    state.phase = 'finished';
    state.endsAt = null;
    ctx.onGameFinished(state.participants);
    return true;
  }

  setupRound(state, ctx, state.roundIndex + 1);
  return true;
}
