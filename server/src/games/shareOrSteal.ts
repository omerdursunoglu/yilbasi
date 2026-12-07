import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type ShareOrStealChoice,
  type ShareOrStealPublicState,
  type ShareOrStealSettings,
  type ShareOrStealVipPrediction,
} from '@yilbasi/shared';
import { shuffleArray } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

interface ShareOrStealPairInternal {
  pairId: string;
  playerAId: string;
  playerBId: string;
  bluffs: Record<string, number>;
  choices: Record<string, ShareOrStealChoice>;
}

export interface ShareOrStealInternalState {
  gameId: 'share-or-steal';
  phase: 'bluff' | 'decision' | 'reveal' | 'finished';
  settings: ShareOrStealSettings;
  roundIndex: number;
  totalRounds: number;
  roundId: string;
  startedAt: number;
  endsAt: number | null;
  pairs: ShareOrStealPairInternal[];
  vipSpectatorId: string | null;
  vipFeaturedPairId: string | null;
  vipPrediction: ShareOrStealVipPrediction | null;
  participants: string[];
  revealData?: ShareOrStealPublicState['reveal'];
}

function getSettings(state: ShareOrStealInternalState): ShareOrStealSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['share-or-steal'];
}

function setupRound(ctx: GameRuntimeContext, state: ShareOrStealInternalState, roundIndex: number): void {
  const shuffled = shuffleArray(ctx.activePlayers.map((p) => p.id));
  const pairs: ShareOrStealPairInternal[] = [];

  for (let i = 0; i + 1 < shuffled.length; i += 2) {
    pairs.push({
      pairId: `pair-${crypto.randomUUID().slice(0, 6)}`,
      playerAId: shuffled[i]!,
      playerBId: shuffled[i + 1]!,
      bluffs: {},
      choices: {},
    });
  }

  const vipSpectatorId = shuffled.length % 2 === 1 ? shuffled[shuffled.length - 1]! : null;
  const vipFeaturedPairId = vipSpectatorId && pairs.length > 0 ? pairs[0]!.pairId : null;

  for (const id of shuffled) {
    if (!state.participants.includes(id)) {
      state.participants.push(id);
    }
  }

  state.roundIndex = roundIndex;
  state.phase = 'bluff';
  state.roundId = `sos-${crypto.randomUUID().slice(0, 8)}`;
  state.pairs = pairs;
  state.vipSpectatorId = vipSpectatorId;
  state.vipFeaturedPairId = vipFeaturedPairId;
  state.vipPrediction = null;
  state.revealData = undefined;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).bluffDurationSec);
}

function findPlayerPair(
  state: ShareOrStealInternalState,
  playerId: string
): ShareOrStealPairInternal | undefined {
  return state.pairs.find((p) => p.playerAId === playerId || p.playerBId === playerId);
}

function transitionToDecision(ctx: GameRuntimeContext, state: ShareOrStealInternalState): void {
  state.phase = 'decision';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).decisionDurationSec);
}

function revealRound(ctx: GameRuntimeContext, state: ShareOrStealInternalState): void {
  const roundParticipants: string[] = [];
  const revealPairs: NonNullable<ShareOrStealPublicState['reveal']>['pairs'] = [];

  for (const pair of state.pairs) {
    const aChoice = pair.choices[pair.playerAId] ?? null;
    const bChoice = pair.choices[pair.playerBId] ?? null;

    if (aChoice) roundParticipants.push(pair.playerAId);
    if (bChoice) roundParticipants.push(pair.playerBId);

    let aPoints = 0;
    let bPoints = 0;
    let outcome: ShareOrStealVipPrediction | 'incomplete' = 'incomplete';

    if (aChoice === 'share' && bChoice === 'share') {
      aPoints = 100;
      bPoints = 100;
      outcome = 'both-share';
    } else if (aChoice === 'steal' && bChoice === 'share') {
      aPoints = 200;
      bPoints = 0;
      outcome = 'one-steals';
    } else if (aChoice === 'share' && bChoice === 'steal') {
      aPoints = 0;
      bPoints = 200;
      outcome = 'one-steals';
    } else if (aChoice === 'steal' && bChoice === 'steal') {
      aPoints = 0;
      bPoints = 0;
      outcome = 'both-steal';
    } else if (aChoice && !bChoice) {
      aPoints = aChoice === 'steal' ? 200 : 100;
    } else if (!aChoice && bChoice) {
      bPoints = bChoice === 'steal' ? 200 : 100;
    }

    if (aPoints > 0) ctx.awardPoints(pair.playerAId, aPoints, true);
    else if (aChoice) ctx.awardPoints(pair.playerAId, 0, true);

    if (bPoints > 0) ctx.awardPoints(pair.playerBId, bPoints, true);
    else if (bChoice) ctx.awardPoints(pair.playerBId, 0, true);

    revealPairs.push({
      pairId: pair.pairId,
      playerAId: pair.playerAId,
      playerANickname: ctx.getPlayerNickname(pair.playerAId),
      playerAChoice: aChoice,
      playerAPoints: aPoints,
      playerBId: pair.playerBId,
      playerBNickname: ctx.getPlayerNickname(pair.playerBId),
      playerBChoice: bChoice,
      playerBPoints: bPoints,
      outcome,
    });
  }

  let vipResult: NonNullable<ShareOrStealPublicState['reveal']>['vipResult'] = null;
  if (state.vipSpectatorId) {
    const featured = revealPairs.find((p) => p.pairId === state.vipFeaturedPairId);
    const won = Boolean(
      featured &&
        state.vipPrediction &&
        featured.outcome !== 'incomplete' &&
        state.vipPrediction === featured.outcome
    );
    const vipPoints = won ? 100 : 0;
    if (vipPoints > 0) {
      ctx.awardPoints(state.vipSpectatorId, vipPoints, true);
    } else if (state.vipPrediction) {
      ctx.awardPoints(state.vipSpectatorId, 0, true);
    }
    if (state.vipPrediction) {
      roundParticipants.push(state.vipSpectatorId);
    }
    vipResult = {
      playerId: state.vipSpectatorId,
      nickname: ctx.getPlayerNickname(state.vipSpectatorId),
      prediction: state.vipPrediction,
      won,
      points: vipPoints,
    };
  }

  state.revealData = {
    pairs: revealPairs,
    vipResult,
  };
  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
  ctx.onRoundFinished(`share-or-steal-round-${state.roundIndex + 1}`, roundParticipants);
}

function nextRoundOrFinish(ctx: GameRuntimeContext, state: ShareOrStealInternalState): boolean {
  if (state.roundIndex + 1 >= state.totalRounds) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }
  setupRound(ctx, state, state.roundIndex + 1);
  return true;
}

export const shareOrStealModule: GameModule<ShareOrStealInternalState> = {
  id: 'share-or-steal',
  meta: GAME_CATALOG['share-or-steal'],

  createInitialState(ctx, options) {
    const settings: ShareOrStealSettings =
      options?.settings && 'bluffDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['share-or-steal'] };

    const state: ShareOrStealInternalState = {
      gameId: 'share-or-steal',
      phase: 'bluff',
      settings,
      roundIndex: 0,
      totalRounds: settings.rounds,
      roundId: '',
      startedAt: ctx.now,
      endsAt: null,
      pairs: [],
      vipSpectatorId: null,
      vipFeaturedPairId: null,
      vipPrediction: null,
      participants: [],
    };
    setupRound(ctx, state, 0);
    return state;
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'share-or-steal:bluff') {
      if (state.phase !== 'bluff' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const pair = findPlayerPair(state, playerId);
      if (!pair) {
        return { accepted: false, message: 'Bu turda VIP seyircisin, blöf kartı gönderemezsin.' };
      }
      if (pair.bluffs[playerId] !== undefined) {
        return { accepted: false, silent: true };
      }
      pair.bluffs[playerId] = action.cardIndex;
      if (!state.participants.includes(playerId)) state.participants.push(playerId);
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    if (action.kind === 'share-or-steal:decide') {
      if (state.phase !== 'decision' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const pair = findPlayerPair(state, playerId);
      if (!pair) {
        return { accepted: false, message: 'Bu turda VIP seyircisin.' };
      }
      if (pair.choices[playerId] !== undefined) {
        return { accepted: false, silent: true };
      }
      pair.choices[playerId] = action.choice;
      if (!state.participants.includes(playerId)) state.participants.push(playerId);
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    if (action.kind === 'share-or-steal:vip-predict') {
      if (state.phase !== 'decision' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (state.vipSpectatorId !== playerId || !state.vipFeaturedPairId) {
        return { accepted: false, silent: true };
      }
      if (state.vipPrediction !== null) {
        return { accepted: false, silent: true };
      }
      state.vipPrediction = action.prediction;
      if (!state.participants.includes(playerId)) state.participants.push(playerId);
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
  },

  handleModAction() {
    return { accepted: false, message: 'Geçersiz moderatör işlemi.' };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'bluff') {
      const allBluffed =
        settings.autoAdvanceOnAllDone &&
        state.pairs.length > 0 &&
        state.pairs.every(
          (p) => p.bluffs[p.playerAId] !== undefined && p.bluffs[p.playerBId] !== undefined
        );
      if (allBluffed || (state.endsAt !== null && ctx.now >= state.endsAt)) {
        transitionToDecision(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'decision') {
      const allPairsDecided =
        state.pairs.length > 0 &&
        state.pairs.every(
          (p) => p.choices[p.playerAId] !== undefined && p.choices[p.playerBId] !== undefined
        );
      const vipDone = !state.vipSpectatorId || !state.vipFeaturedPairId || state.vipPrediction !== null;
      const allDone = settings.autoAdvanceOnAllDone && allPairsDecided && vipDone;

      if (allDone || (state.endsAt !== null && ctx.now >= state.endsAt)) {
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
    if (state.phase === 'bluff') {
      transitionToDecision(ctx, state);
      return true;
    }
    if (state.phase === 'decision') {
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
    if ('bluffDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts() {
    // Hazır blöf kartları kullanılıyor, serbest metin yok.
  },

  getPublicState(state, viewerPlayerId) {
    const pair = viewerPlayerId ? findPlayerPair(state, viewerPlayerId) : undefined;
    const partnerId = pair
      ? pair.playerAId === viewerPlayerId
        ? pair.playerBId
        : pair.playerAId
      : null;

    const decidedPlayerIds: string[] = [];
    for (const p of state.pairs) {
      if (p.choices[p.playerAId] !== undefined) decidedPlayerIds.push(p.playerAId);
      if (p.choices[p.playerBId] !== undefined) decidedPlayerIds.push(p.playerBId);
    }
    if (state.vipSpectatorId && state.vipPrediction !== null) {
      decidedPlayerIds.push(state.vipSpectatorId);
    }

    const featured = state.vipFeaturedPairId
      ? state.pairs.find((p) => p.pairId === state.vipFeaturedPairId)
      : undefined;

    const out: ShareOrStealPublicState = {
      gameId: 'share-or-steal',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.totalRounds,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      myPair:
        pair && partnerId && viewerPlayerId
          ? {
              pairId: pair.pairId,
              partnerId,
              partnerNickname: partnerId,
              myBluffIndex: pair.bluffs[viewerPlayerId] ?? null,
              partnerBluffIndex: pair.bluffs[partnerId] ?? null,
              // Güvenlik: eşin kararı reveal öncesi asla gönderilmez
              myChoice: pair.choices[viewerPlayerId] ?? null,
              partnerDecided: pair.choices[partnerId] !== undefined,
            }
          : null,
      isVipSpectator: Boolean(viewerPlayerId && state.vipSpectatorId === viewerPlayerId),
      vipFeaturedPair: featured
        ? {
            pairId: featured.pairId,
            playerAId: featured.playerAId,
            playerANickname: featured.playerAId,
            playerBId: featured.playerBId,
            playerBNickname: featured.playerBId,
          }
        : null,
      myVipPrediction:
        viewerPlayerId && state.vipSpectatorId === viewerPlayerId ? state.vipPrediction : null,
      decidedPlayerIds,
    };

    if ((state.phase === 'reveal' || state.phase === 'finished') && state.revealData) {
      out.reveal = state.revealData;
    }

    return out;
  },
};

export function enrichShareOrStealNicknames(
  pub: ShareOrStealPublicState,
  getNickname: (id: string) => string
): ShareOrStealPublicState {
  if (pub.myPair) {
    pub.myPair = {
      ...pub.myPair,
      partnerNickname: getNickname(pub.myPair.partnerId),
    };
  }
  if (pub.vipFeaturedPair) {
    pub.vipFeaturedPair = {
      ...pub.vipFeaturedPair,
      playerANickname: getNickname(pub.vipFeaturedPair.playerAId),
      playerBNickname: getNickname(pub.vipFeaturedPair.playerBId),
    };
  }
  if (pub.reveal) {
    pub.reveal = {
      ...pub.reveal,
      pairs: pub.reveal.pairs.map((p) => ({
        ...p,
        playerANickname: getNickname(p.playerAId),
        playerBNickname: getNickname(p.playerBId),
      })),
      vipResult: pub.reveal.vipResult
        ? {
            ...pub.reveal.vipResult,
            nickname: getNickname(pub.reveal.vipResult.playerId),
          }
        : null,
    };
  }
  return pub;
}
