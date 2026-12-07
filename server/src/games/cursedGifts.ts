import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type CursedGiftBoxReward,
  type CursedGiftsPublicState,
  type CursedGiftsReactionEmoji,
  type CursedGiftsSettings,
} from '@yilbasi/shared';
import { shuffleArray } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

const BASE_SAFE_REWARDS: readonly CursedGiftBoxReward[] = [
  { kind: 'points', value: 40, label: '+40' },
  { kind: 'points', value: 60, label: '+60' },
  { kind: 'points', value: 80, label: '+80' },
  { kind: 'points', value: 100, label: '+100' },
  { kind: 'points', value: 120, label: '+120' },
  { kind: 'points', value: 150, label: '+150' },
  { kind: 'points', value: 200, label: '+200' },
  { kind: 'multiplier', value: 2, label: 'x2' },
  { kind: 'points', value: 250, label: '+250' },
];

const BOMB_REWARD: CursedGiftBoxReward = { kind: 'bomb', label: '2026 Laneti' };
const REACTION_COOLDOWN_MS = 600;
const REACTION_TTL_MS = 6000;

export interface CursedGiftsInternalState {
  gameId: 'cursed-gifts';
  phase: 'choosing' | 'round-over' | 'finished';
  settings: CursedGiftsSettings;
  roundIndex: number;
  totalRounds: number;
  roundId: string;
  startedAt: number;
  endsAt: number | null;
  stepNumber: number;
  pot: number;
  /** Gizli kutu içerikleri (0..11) — istemciye tur bitmeden asla gönderilmez */
  boxes: CursedGiftBoxReward[];
  openSequence: number[];
  openedBoxes: Array<{ boxIndex: number; reward: CursedGiftBoxReward }>;
  lastOpenedBox: { boxIndex: number; reward: CursedGiftBoxReward } | null;
  inRoundPlayerIds: string[];
  cashedOutPlayers: Array<{ playerId: string; nickname: string; points: number }>;
  eliminatedPlayerIds: string[];
  decisions: Record<string, 'continue' | 'cash-out'>;
  reactions: Array<{
    id: string;
    playerId: string;
    nickname: string;
    emoji: CursedGiftsReactionEmoji;
    at: number;
  }>;
  lastReactionAt: Record<string, number>;
  participants: string[];
}

function getSettings(state: CursedGiftsInternalState): CursedGiftsSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['cursed-gifts'];
}

function setupRound(
  ctx: GameRuntimeContext,
  state: CursedGiftsInternalState,
  roundIndex: number
): void {
  const allRewards: CursedGiftBoxReward[] = [
    ...BASE_SAFE_REWARDS,
    BOMB_REWARD,
    BOMB_REWARD,
    BOMB_REWARD,
  ];
  const boxes = shuffleArray(allRewards);
  const openSequence = shuffleArray([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const activeIds = ctx.activePlayers.map((p) => p.id);

  for (const id of activeIds) {
    if (!state.participants.includes(id)) state.participants.push(id);
  }

  state.roundIndex = roundIndex;
  state.phase = 'choosing';
  state.roundId = `cg-${crypto.randomUUID().slice(0, 8)}`;
  state.stepNumber = 0;
  state.pot = 0;
  state.boxes = boxes;
  state.openSequence = openSequence;
  state.openedBoxes = [];
  state.lastOpenedBox = null;
  state.inRoundPlayerIds = [...activeIds];
  state.cashedOutPlayers = [];
  state.eliminatedPlayerIds = [];
  state.decisions = {};
  state.reactions = [];
  state.lastReactionAt = {};
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).decisionDurationSec);
}

function finishRound(ctx: GameRuntimeContext, state: CursedGiftsInternalState): void {
  state.phase = 'round-over';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).roundOverDurationSec);
  const roundParticipants = [
    ...state.cashedOutPlayers.map((c) => c.playerId),
    ...state.eliminatedPlayerIds,
  ];
  ctx.onRoundFinished(`cursed-gifts-round-${state.roundIndex + 1}`, roundParticipants);
}

function resolveStepAndOpenBox(ctx: GameRuntimeContext, state: CursedGiftsInternalState): void {
  const remaining: string[] = [];

  for (const pid of state.inRoundPlayerIds) {
    const decision = state.decisions[pid] ?? 'continue';
    if (decision === 'cash-out') {
      const earned = state.pot;
      ctx.awardPoints(pid, earned, true);
      state.cashedOutPlayers.push({
        playerId: pid,
        nickname: ctx.getPlayerNickname(pid),
        points: earned,
      });
    } else {
      remaining.push(pid);
    }
  }

  state.inRoundPlayerIds = remaining;
  state.decisions = {};

  if (remaining.length === 0) {
    finishRound(ctx, state);
    return;
  }

  const nextBoxIndex = state.openSequence[state.openedBoxes.length];
  if (nextBoxIndex === undefined) {
    // Tüm kutular açıldıysa kalanlar kasayı alır
    for (const pid of state.inRoundPlayerIds) {
      ctx.awardPoints(pid, state.pot, true);
      state.cashedOutPlayers.push({
        playerId: pid,
        nickname: ctx.getPlayerNickname(pid),
        points: state.pot,
      });
    }
    state.inRoundPlayerIds = [];
    finishRound(ctx, state);
    return;
  }

  const reward = state.boxes[nextBoxIndex]!;
  const opened = { boxIndex: nextBoxIndex, reward };
  state.openedBoxes.push(opened);
  state.lastOpenedBox = opened;

  if (reward.kind === 'bomb') {
    for (const pid of state.inRoundPlayerIds) {
      ctx.awardPoints(pid, 0, true);
      state.eliminatedPlayerIds.push(pid);
    }
    state.inRoundPlayerIds = [];
    finishRound(ctx, state);
    return;
  }

  if (reward.kind === 'points') {
    state.pot += reward.value;
  } else {
    state.pot = state.pot > 0 ? state.pot * 2 : 100;
  }

  const safeOpenedCount = state.openedBoxes.filter((b) => b.reward.kind !== 'bomb').length;
  if (safeOpenedCount >= BASE_SAFE_REWARDS.length) {
    for (const pid of state.inRoundPlayerIds) {
      ctx.awardPoints(pid, state.pot, true);
      state.cashedOutPlayers.push({
        playerId: pid,
        nickname: ctx.getPlayerNickname(pid),
        points: state.pot,
      });
    }
    state.inRoundPlayerIds = [];
    finishRound(ctx, state);
    return;
  }

  state.stepNumber += 1;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).decisionDurationSec);
}

function nextRoundOrFinish(ctx: GameRuntimeContext, state: CursedGiftsInternalState): boolean {
  if (state.roundIndex + 1 >= state.totalRounds) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }
  setupRound(ctx, state, state.roundIndex + 1);
  return true;
}

export const cursedGiftsModule: GameModule<CursedGiftsInternalState> = {
  id: 'cursed-gifts',
  meta: GAME_CATALOG['cursed-gifts'],

  createInitialState(ctx, options) {
    const settings: CursedGiftsSettings =
      options?.settings &&
      'decisionDurationSec' in options.settings &&
      'roundOverDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['cursed-gifts'] };

    const state: CursedGiftsInternalState = {
      gameId: 'cursed-gifts',
      phase: 'choosing',
      settings,
      roundIndex: 0,
      totalRounds: settings.rounds,
      roundId: '',
      startedAt: ctx.now,
      endsAt: null,
      stepNumber: 0,
      pot: 0,
      boxes: [],
      openSequence: [],
      openedBoxes: [],
      lastOpenedBox: null,
      inRoundPlayerIds: [],
      cashedOutPlayers: [],
      eliminatedPlayerIds: [],
      decisions: {},
      reactions: [],
      lastReactionAt: {},
      participants: [],
    };
    setupRound(ctx, state, 0);
    return state;
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'cursed-gifts:decide') {
      if (state.phase !== 'choosing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (action.stepNumber !== state.stepNumber) {
        return { accepted: false, silent: true };
      }
      if (!state.inRoundPlayerIds.includes(playerId)) {
        return { accepted: false, message: 'Bu turda zaten çekildin veya elendin.' };
      }
      if (state.decisions[playerId]) {
        return { accepted: false, silent: true };
      }
      state.decisions[playerId] = action.decision;
      if (!state.participants.includes(playerId)) state.participants.push(playerId);
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    if (action.kind === 'cursed-gifts:react') {
      if (state.phase === 'finished' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const canReact =
        state.phase === 'round-over' ||
        state.eliminatedPlayerIds.includes(playerId) ||
        state.cashedOutPlayers.some((c) => c.playerId === playerId);
      if (!canReact) {
        return { accepted: false, message: 'Tepki emojisi çekilen veya elenen oyuncular içindir.' };
      }

      const lastAt = state.lastReactionAt[playerId] ?? 0;
      if (ctx.now - lastAt < REACTION_COOLDOWN_MS) {
        return { accepted: false, silent: true };
      }
      state.lastReactionAt[playerId] = ctx.now;
      state.reactions = state.reactions.filter((r) => ctx.now - r.at <= REACTION_TTL_MS);
      state.reactions.push({
        id: `rx-${crypto.randomUUID().slice(0, 6)}`,
        playerId,
        nickname: ctx.getPlayerNickname(playerId),
        emoji: action.emoji,
        at: ctx.now,
      });
      if (state.reactions.length > 20) {
        state.reactions = state.reactions.slice(-20);
      }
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

    if (state.phase === 'choosing') {
      const allDecided =
        settings.autoAdvanceOnAllDone &&
        state.inRoundPlayerIds.length > 0 &&
        state.inRoundPlayerIds.every((id) => Boolean(state.decisions[id]));

      if (allDecided || (state.endsAt !== null && ctx.now >= state.endsAt)) {
        resolveStepAndOpenBox(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'round-over' && state.endsAt !== null && ctx.now >= state.endsAt) {
      return nextRoundOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'choosing') {
      resolveStepAndOpenBox(ctx, state);
      return true;
    }
    if (state.phase === 'round-over') {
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
    if ('decisionDurationSec' in settings && 'roundOverDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts() {
    // Sabit emoji listesi dışında metin yok.
  },

  getPublicState(state, viewerPlayerId) {
    let myStatus: CursedGiftsPublicState['myStatus'] = 'spectator';
    if (viewerPlayerId) {
      if (state.inRoundPlayerIds.includes(viewerPlayerId)) myStatus = 'active';
      else if (state.cashedOutPlayers.some((c) => c.playerId === viewerPlayerId)) myStatus = 'cashed-out';
      else if (state.eliminatedPlayerIds.includes(viewerPlayerId)) myStatus = 'eliminated';
    }

    const out: CursedGiftsPublicState = {
      gameId: 'cursed-gifts',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.totalRounds,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      stepNumber: state.stepNumber,
      pot: state.pot,
      openedBoxes: state.openedBoxes,
      lastOpenedBox: state.lastOpenedBox,
      inRoundPlayerIds: state.inRoundPlayerIds,
      cashedOutPlayers: state.cashedOutPlayers,
      eliminatedPlayerIds: state.eliminatedPlayerIds,
      myStatus,
      myDecision: viewerPlayerId ? state.decisions[viewerPlayerId] ?? null : null,
      decidedPlayerIds: Object.keys(state.decisions),
      reactions: state.reactions,
    };

    // Güvenlik: kapalı kutu içerikleri sadece tur bitince açılır
    if (state.phase === 'round-over' || state.phase === 'finished') {
      const openedSet = new Set(state.openedBoxes.map((b) => b.boxIndex));
      out.revealedAllBoxes = state.boxes.map((reward, boxIndex) => ({
        boxIndex,
        reward,
        wasOpened: openedSet.has(boxIndex),
      }));
    }

    return out;
  },
};

export function enrichCursedGiftsNicknames(
  pub: CursedGiftsPublicState,
  getNickname: (id: string) => string
): CursedGiftsPublicState {
  pub.cashedOutPlayers = pub.cashedOutPlayers.map((c) => ({
    ...c,
    nickname: getNickname(c.playerId),
  }));
  pub.reactions = pub.reactions.map((r) => ({
    ...r,
    nickname: getNickname(r.playerId),
  }));
  return pub;
}
