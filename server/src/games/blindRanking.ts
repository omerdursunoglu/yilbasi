import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type BlindRankingPublicState,
  type BlindRankingSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type BlindRankingItem } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

interface RoundBoard {
  slots: Record<number, string>; // slot (1..5) -> item
  manualCount: number;
}

interface BlindRankingRevealInternal {
  consensus: Array<{ rank: number; item: string; avgSlot: number }>;
  playerResults: Record<
    string,
    {
      score: number;
      placements: Array<{
        item: string;
        mySlot: number;
        consensusRank: number;
        points: number;
      }>;
    }
  >;
  topScorers: Array<{ playerId: string; nickname: string; points: number }>;
  marginalPlayer: { playerId: string; nickname: string; distance: number } | null;
}

export interface BlindRankingInternalState {
  gameId: 'blind-ranking';
  phase: 'placing' | 'reveal' | 'finished';
  settings: BlindRankingSettings;
  themes: Array<{ id: string; theme: string; items: string[] }>;
  roundIndex: number;
  roundId: string;
  itemIndex: number;
  startedAt: number;
  endsAt: number | null;
  boards: Record<string, RoundBoard>;
  participants: string[];
  revealInternal?: BlindRankingRevealInternal;
}

function getSettings(state: BlindRankingInternalState): BlindRankingSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['blind-ranking'];
}

function getEmptySlot(board: RoundBoard): number | null {
  for (let s = 1; s <= 5; s++) {
    if (!board.slots[s]) return s;
  }
  return null;
}

function hasPlacedItem(board: RoundBoard, item: string): boolean {
  return Object.values(board.slots).includes(item);
}

function fillMissingPlacementsForCurrentItem(
  ctx: GameRuntimeContext,
  state: BlindRankingInternalState
): void {
  const themeObj = state.themes[state.roundIndex];
  const currentItem = themeObj?.items[state.itemIndex];
  if (!currentItem) return;

  const playerIds = new Set([
    ...ctx.activePlayers.map((p) => p.id),
    ...Object.keys(state.boards),
  ]);

  for (const pid of playerIds) {
    const board = state.boards[pid];
    if (!board || board.manualCount === 0) continue;
    if (!hasPlacedItem(board, currentItem)) {
      const emptySlot = getEmptySlot(board);
      if (emptySlot !== null) {
        board.slots[emptySlot] = currentItem;
      }
    }
  }
}

function advanceItemOrReveal(ctx: GameRuntimeContext, state: BlindRankingInternalState): void {
  fillMissingPlacementsForCurrentItem(ctx, state);

  if (state.itemIndex + 1 < 5) {
    state.itemIndex += 1;
    state.startedAt = ctx.now;
    state.endsAt = computeEndsAt(ctx.now, getSettings(state).itemDurationSec);
    return;
  }

  revealRound(ctx, state);
}

function revealRound(ctx: GameRuntimeContext, state: BlindRankingInternalState): void {
  const themeObj = state.themes[state.roundIndex]!;
  const items = themeObj.items;

  const activeBoards = Object.entries(state.boards).filter(([, b]) => b.manualCount > 0);

  // Eğer kimse yerleştirme yapmadıysa varsayılan sıralama
  const itemAvgSlots = items.map((item, idx) => {
    if (activeBoards.length === 0) {
      return { item, idx, avgSlot: idx + 1 };
    }
    let sum = 0;
    let count = 0;
    for (const [, board] of activeBoards) {
      const entry = Object.entries(board.slots).find(([, val]) => val === item);
      if (entry) {
        sum += Number(entry[0]);
        count += 1;
      }
    }
    return {
      item,
      idx,
      avgSlot: count > 0 ? Number((sum / count).toFixed(2)) : idx + 1,
    };
  });

  const sortedConsensus = [...itemAvgSlots].sort((a, b) => {
    if (a.avgSlot !== b.avgSlot) return a.avgSlot - b.avgSlot;
    return a.idx - b.idx;
  });

  const consensus = sortedConsensus.map((entry, idx) => ({
    rank: idx + 1,
    item: entry.item,
    avgSlot: entry.avgSlot,
  }));

  const rankByItem = new Map<string, number>();
  const avgByItem = new Map<string, number>();
  for (const c of consensus) {
    rankByItem.set(c.item, c.rank);
    avgByItem.set(c.item, c.avgSlot);
  }

  const playerResults: BlindRankingRevealInternal['playerResults'] = {};
  const topScorers: Array<{ playerId: string; nickname: string; points: number }> = [];
  let marginalPlayer: { playerId: string; nickname: string; distance: number } | null = null;
  const roundParticipants: string[] = [];

  for (const [playerId, board] of activeBoards) {
    roundParticipants.push(playerId);
    let score = 0;
    let totalDistance = 0;
    const placements: Array<{
      item: string;
      mySlot: number;
      consensusRank: number;
      points: number;
    }> = [];

    for (const [slotStr, item] of Object.entries(board.slots)) {
      const mySlot = Number(slotStr);
      const consensusRank = rankByItem.get(item) ?? mySlot;
      const avgSlot = avgByItem.get(item) ?? consensusRank;
      const diff = Math.abs(mySlot - consensusRank);
      const points = diff === 0 ? 40 : diff === 1 ? 20 : 0;
      score += points;
      totalDistance += Math.abs(mySlot - avgSlot);
      placements.push({ item, mySlot, consensusRank, points });
    }

    placements.sort((a, b) => a.mySlot - b.mySlot);
    playerResults[playerId] = { score, placements };

    ctx.awardPoints(playerId, score, true);
    topScorers.push({
      playerId,
      nickname: ctx.getPlayerNickname(playerId),
      points: score,
    });

    const roundedDist = Number(totalDistance.toFixed(1));
    if (
      activeBoards.length >= 2 &&
      roundedDist > 0 &&
      (!marginalPlayer || roundedDist > marginalPlayer.distance)
    ) {
      marginalPlayer = {
        playerId,
        nickname: ctx.getPlayerNickname(playerId),
        distance: roundedDist,
      };
    }
  }

  topScorers.sort((a, b) => b.points - a.points);

  state.revealInternal = {
    consensus,
    playerResults,
    topScorers,
    marginalPlayer,
  };
  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
  ctx.onRoundFinished(`blind-ranking-round-${state.roundIndex + 1}`, roundParticipants);
}

function nextRoundOrFinish(ctx: GameRuntimeContext, state: BlindRankingInternalState): boolean {
  if (state.roundIndex + 1 >= state.themes.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }
  state.roundIndex += 1;
  state.phase = 'placing';
  state.roundId = `br-${crypto.randomUUID().slice(0, 8)}`;
  state.itemIndex = 0;
  state.boards = {};
  state.revealInternal = undefined;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).itemDurationSec);
  return true;
}

export const blindRankingModule: GameModule<BlindRankingInternalState> = {
  id: 'blind-ranking',
  meta: GAME_CATALOG['blind-ranking'],

  createInitialState(ctx, options) {
    const settings: BlindRankingSettings =
      options?.settings && 'itemDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['blind-ranking'] };

    const pools = loadGameDataPools();
    const selected: BlindRankingItem[] = shuffleArray(pools.blindRanking).slice(0, settings.rounds);
    const themes = selected.map((t) => ({
      id: t.id,
      theme: t.theme,
      items: shuffleArray(t.items),
    }));

    return {
      gameId: 'blind-ranking',
      phase: 'placing',
      settings,
      themes,
      roundIndex: 0,
      roundId: `br-${crypto.randomUUID().slice(0, 8)}`,
      itemIndex: 0,
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.itemDurationSec),
      boards: {},
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'blind-ranking:place') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'placing' || action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    if (action.itemIndex !== state.itemIndex) {
      return { accepted: false, silent: true };
    }
    const themeObj = state.themes[state.roundIndex];
    const currentItem = themeObj?.items[state.itemIndex];
    if (!currentItem) {
      return { accepted: false, silent: true };
    }

    const board: RoundBoard = state.boards[playerId] ?? { slots: {}, manualCount: 0 };
    if (hasPlacedItem(board, currentItem)) {
      return { accepted: false, silent: true };
    }
    if (board.slots[action.slot]) {
      return { accepted: false, message: 'Bu yuva zaten dolu, başka bir yuva seç.' };
    }

    board.slots[action.slot] = currentItem;
    board.manualCount += 1;
    state.boards[playerId] = board;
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

    if (state.phase === 'placing') {
      const themeObj = state.themes[state.roundIndex];
      const currentItem = themeObj?.items[state.itemIndex];
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allPlaced =
        Boolean(currentItem) &&
        settings.autoAdvanceOnAllDone &&
        activeIds.length > 0 &&
        activeIds.every((id) => {
          const b = state.boards[id];
          return Boolean(b && currentItem && hasPlacedItem(b, currentItem));
        });

      if (allPlaced || (state.endsAt !== null && ctx.now >= state.endsAt)) {
        advanceItemOrReveal(ctx, state);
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
    if (state.phase === 'placing') {
      advanceItemOrReveal(ctx, state);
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
    if ('itemDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts() {
    // Serbest metin yok.
  },

  getPublicState(state, viewerPlayerId) {
    const themeObj = state.themes[state.roundIndex] ?? state.themes[0]!;
    const currentItem =
      state.phase === 'placing' ? themeObj.items[state.itemIndex] ?? null : null;

    const placedCurrentItemPlayerIds: string[] = [];
    if (currentItem) {
      for (const [pid, board] of Object.entries(state.boards)) {
        if (hasPlacedItem(board, currentItem)) {
          placedCurrentItemPlayerIds.push(pid);
        }
      }
    }

    const myBoard = viewerPlayerId ? state.boards[viewerPlayerId] : undefined;

    const out: BlindRankingPublicState = {
      gameId: 'blind-ranking',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.themes.length,
      theme: themeObj.theme,
      itemIndex: state.itemIndex,
      totalItems: 5,
      currentItem,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      mySlots: myBoard ? { ...myBoard.slots } : {},
      placedCurrentItemPlayerIds,
    };

    if ((state.phase === 'reveal' || state.phase === 'finished') && state.revealInternal) {
      const myRes = viewerPlayerId ? state.revealInternal.playerResults[viewerPlayerId] : undefined;
      out.reveal = {
        consensus: state.revealInternal.consensus,
        myScore: myRes?.score ?? 0,
        myPlacements: myRes?.placements ?? [],
        topScorers: state.revealInternal.topScorers,
        marginalPlayer: state.revealInternal.marginalPlayer,
      };
    }

    return out;
  },
};

export function enrichBlindRankingNicknames(
  pub: BlindRankingPublicState,
  getNickname: (id: string) => string
): BlindRankingPublicState {
  if (pub.reveal) {
    pub.reveal = {
      ...pub.reveal,
      topScorers: pub.reveal.topScorers.map((t) => ({
        ...t,
        nickname: getNickname(t.playerId),
      })),
      marginalPlayer: pub.reveal.marginalPlayer
        ? {
            ...pub.reveal.marginalPlayer,
            nickname: getNickname(pub.reveal.marginalPlayer.playerId),
          }
        : null,
    };
  }
  return pub;
}
