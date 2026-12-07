import crypto from 'node:crypto';
import { GAME_CATALOG, type MidnightPanicPublicState } from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type MidnightPanicItem } from '../data/loader.js';
import { normalizeForComparison } from '../security/sanitizer.js';
import type { GameModule, GameRuntimeContext } from './GameModule.js';

const INITIAL_TURN_MS = 10_000;
const MIN_TURN_MS = 5_000;
const STEP_DECREASE_MS = 500;
const ROUND_OVER_PAUSE_MS = 6_000;
const ROUNDS_PER_MATCH = 3;

function normalizeTurkishFirstChar(ch: string): string {
  switch (ch) {
    case 'İ':
    case 'i':
      return 'i';
    case 'I':
    case 'ı':
      return 'ı';
    case 'Ç':
    case 'ç':
      return 'ç';
    case 'Ş':
    case 'ş':
      return 'ş';
    case 'Ğ':
    case 'ğ':
      return 'ğ';
    case 'Ü':
    case 'ü':
      return 'ü';
    case 'Ö':
    case 'ö':
      return 'ö';
    default:
      return ch.toLowerCase();
  }
}

export interface MidnightPanicInternalState {
  gameId: 'midnight-panic';
  phase: 'playing' | 'round-over' | 'finished';
  items: MidnightPanicItem[];
  roundIndex: number;
  roundId: string;
  alivePlayerIds: string[];
  eliminatedOrder: string[]; // İlk elenenden son elenene
  currentHolderId: string | null;
  previousHolderId: string | null;
  turnStartedAt: number;
  turnEndsAt: number;
  turnDurationMs: number;
  usedWords: Array<{
    id: string;
    word: string;
    normalized: string;
    playerId: string;
    nickname: string;
    approved: boolean;
  }>;
  lastEvent: MidnightPanicPublicState['lastEvent'];
  survivorWinners?: Array<{ playerId: string; nickname: string; points: number }>;
  participants: string[];
  roundOverEndsAt: number;
}

function pickRandomHolder(aliveIds: string[], excludeId: string | null): string | null {
  const pool = aliveIds.filter((id) => id !== excludeId);
  const source = pool.length > 0 ? pool : aliveIds;
  return shuffleArray(source)[0] ?? null;
}

export const midnightPanicModule: GameModule<MidnightPanicInternalState> = {
  id: 'midnight-panic',
  meta: GAME_CATALOG['midnight-panic'],

  createInitialState(ctx) {
    const pools = loadGameDataPools();
    const items = shuffleArray(pools.midnightPanic).slice(0, ROUNDS_PER_MATCH);
    const aliveIds = ctx.activePlayers.map((p) => p.id);
    const holder = pickRandomHolder(aliveIds, null);

    return {
      gameId: 'midnight-panic',
      phase: 'playing',
      items,
      roundIndex: 0,
      roundId: `mp-${crypto.randomUUID().slice(0, 8)}`,
      alivePlayerIds: aliveIds,
      eliminatedOrder: [],
      currentHolderId: holder,
      previousHolderId: null,
      turnStartedAt: ctx.now,
      turnEndsAt: ctx.now + INITIAL_TURN_MS,
      turnDurationMs: INITIAL_TURN_MS,
      usedWords: [],
      lastEvent: null,
      participants: [...aliveIds],
      roundOverEndsAt: 0,
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'midnight-panic:word') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'playing' || action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    if (playerId !== state.currentHolderId) {
      return { accepted: false, silent: true };
    }

    const check = ctx.validateText(action.word, { minLength: 2, maxLength: 40 });
    if (!check.ok) {
      return { accepted: false, message: check.reasons[0] ?? 'Geçersiz kelime.' };
    }

    const word = check.sanitized;
    if (!/^[\p{L}\s-]+$/u.test(word)) {
      return { accepted: false, message: 'Sadece harflerden oluşan gerçek bir kelime yazın.' };
    }
    if (/(.)\1{2,}/iu.test(word.replace(/\s+/g, ''))) {
      return { accepted: false, message: 'Aynı harfi tekrar eden uydurma kelime kabul edilmez.' };
    }

    const item = state.items[state.roundIndex]!;
    const firstChar = normalizeTurkishFirstChar(word.trim().charAt(0));
    const expectedChar = normalizeTurkishFirstChar(item.letter);

    // Türkçe İ/I esnekliği veya tam harf eşleşmesi
    const letterMatches =
      firstChar === expectedChar ||
      (expectedChar === 'i' && firstChar === 'ı') ||
      (expectedChar === 'ı' && firstChar === 'i');

    if (!letterMatches) {
      return {
        accepted: false,
        message: `Kelime "${item.letter}" harfiyle başlamalı!`,
      };
    }

    const normalized = normalizeForComparison(word);
    if (!normalized || normalized.length < 2) {
      return { accepted: false, message: 'Geçerli bir kelime yazın.' };
    }
    if (state.usedWords.some((u) => u.approved && u.normalized === normalized)) {
      return { accepted: false, message: 'Bu kelime bu turda zaten kullanıldı!' };
    }

    const nickname = ctx.getPlayerNickname(playerId);
    state.usedWords.push({
      id: `mpw-${crypto.randomUUID().slice(0, 6)}`,
      word,
      normalized,
      playerId,
      nickname,
      approved: true,
    });

    if (!state.participants.includes(playerId)) {
      state.participants.push(playerId);
    }
    ctx.markPlayerAction(playerId);

    const nextHolder = pickRandomHolder(state.alivePlayerIds, playerId);
    state.previousHolderId = playerId;
    state.currentHolderId = nextHolder;
    state.turnDurationMs = Math.max(MIN_TURN_MS, state.turnDurationMs - STEP_DECREASE_MS);
    state.turnStartedAt = ctx.now;
    state.turnEndsAt = ctx.now + state.turnDurationMs;
    state.lastEvent = {
      type: 'passed',
      playerId,
      nickname,
      word,
      message: `${nickname} "${word}" dedi ve bombayı devretti!`,
      at: ctx.now,
    };

    return { accepted: true };
  },

  handleModAction(ctx, state, action) {
    if (action.kind !== 'midnight-panic:reject-word') {
      return { accepted: false, message: 'Geçersiz moderatör işlemi.' };
    }
    if (state.phase !== 'playing' || action.roundId !== state.roundId) {
      return { accepted: false, message: 'Tur şu an aktif değil.' };
    }

    const targetWord = state.usedWords.find((w) => w.id === action.wordId && w.approved);
    if (!targetWord) {
      return { accepted: false, message: 'Kelime bulunamadı.' };
    }

    targetWord.approved = false;
    // Eğer oyuncu hala oyundaysa bombayı hızlıca geri ver (6 sn ceza süresi)
    if (state.alivePlayerIds.includes(targetWord.playerId)) {
      state.currentHolderId = targetWord.playerId;
      state.turnStartedAt = ctx.now;
      state.turnEndsAt = ctx.now + Math.min(6_000, state.turnDurationMs);
    }
    state.lastEvent = {
      type: 'rejected',
      playerId: targetWord.playerId,
      nickname: targetWord.nickname,
      word: targetWord.word,
      message: `Moderatör "${targetWord.word}" kelimesine itiraz etti! Bomba ${targetWord.nickname}'e döndü!`,
      at: ctx.now,
    };

    return { accepted: true };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;

    if (state.phase === 'playing') {
      if (state.alivePlayerIds.length <= 1) {
        finishPanicRound(ctx, state);
        return true;
      }

      if (ctx.now >= state.turnEndsAt && state.currentHolderId) {
        const explodedId = state.currentHolderId;
        const nickname = ctx.getPlayerNickname(explodedId);
        state.alivePlayerIds = state.alivePlayerIds.filter((id) => id !== explodedId);
        state.eliminatedOrder.push(explodedId);
        state.lastEvent = {
          type: 'exploded',
          playerId: explodedId,
          nickname,
          message: `💥 Konfeti ${nickname}'in elinde patladı!`,
          at: ctx.now,
        };

        if (state.alivePlayerIds.length <= 1) {
          finishPanicRound(ctx, state);
          return true;
        }

        const nextHolder = pickRandomHolder(state.alivePlayerIds, explodedId);
        state.currentHolderId = nextHolder;
        state.turnDurationMs = Math.max(MIN_TURN_MS, state.turnDurationMs);
        state.turnStartedAt = ctx.now;
        state.turnEndsAt = ctx.now + state.turnDurationMs;
        return true;
      }
      return false;
    }

    if (state.phase === 'round-over' && ctx.now >= state.roundOverEndsAt) {
      return nextPanicRoundOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'playing') {
      finishPanicRound(ctx, state);
      return true;
    }
    if (state.phase === 'round-over') {
      return nextPanicRoundOrFinish(ctx, state);
    }
    return false;
  },

  adjustTimersForPause(state, pausedDurationMs) {
    state.turnStartedAt += pausedDurationMs;
    state.turnEndsAt += pausedDurationMs;
    if (state.roundOverEndsAt > 0) {
      state.roundOverEndsAt += pausedDurationMs;
    }
  },

  wipeUserTexts(state) {
    state.usedWords = [];
    state.lastEvent = null;
  },

  getPublicState(state) {
    const item = state.items[state.roundIndex] ?? state.items[0]!;
    return {
      gameId: 'midnight-panic',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.items.length,
      category: item.category,
      letter: item.letter,
      currentHolderId: state.currentHolderId,
      currentHolderNickname: state.currentHolderId,
      turnStartedAt: state.turnStartedAt,
      turnEndsAt: state.turnEndsAt,
      turnDurationMs: state.turnDurationMs,
      alivePlayerIds: state.alivePlayerIds,
      eliminatedPlayerIds: state.eliminatedOrder,
      usedWords: state.usedWords.slice(-10).map((w) => ({
        id: w.id,
        word: w.word,
        playerId: w.playerId,
        nickname: w.nickname,
        approved: w.approved,
      })),
      lastEvent: state.lastEvent,
      survivorWinners: state.survivorWinners,
    };
  },
};

export function enrichMidnightPanicNicknames(
  pub: MidnightPanicPublicState,
  getNickname: (id: string) => string
): MidnightPanicPublicState {
  if (pub.currentHolderId) {
    pub.currentHolderNickname = getNickname(pub.currentHolderId);
  }
  return pub;
}

function finishPanicRound(ctx: GameRuntimeContext, state: MidnightPanicInternalState): void {
  // Hayatta kalan son 1 kişi + en son elenen 2 kişi = son 3 kişi puanları paylaşır
  const rankingIds = [
    ...state.alivePlayerIds,
    ...[...state.eliminatedOrder].reverse(),
  ];
  const top3 = rankingIds.slice(0, 3);
  const prizePoints = [150, 100, 60];

  const survivorWinners: Array<{ playerId: string; nickname: string; points: number }> = [];
  for (let i = 0; i < top3.length; i++) {
    const pid = top3[i]!;
    const pts = prizePoints[i] ?? 40;
    ctx.awardPoints(pid, pts, true);
    survivorWinners.push({
      playerId: pid,
      nickname: ctx.getPlayerNickname(pid),
      points: pts,
    });
  }

  for (const pid of rankingIds.slice(3)) {
    ctx.awardPoints(pid, 15, true);
  }

  state.survivorWinners = survivorWinners;
  state.currentHolderId = null;
  state.phase = 'round-over';
  state.roundOverEndsAt = ctx.now + ROUND_OVER_PAUSE_MS;
  ctx.onRoundFinished(`midnight-panic-round-${state.roundIndex + 1}`, rankingIds);
}

function nextPanicRoundOrFinish(
  ctx: GameRuntimeContext,
  state: MidnightPanicInternalState
): boolean {
  if (state.roundIndex + 1 >= state.items.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  const aliveIds = ctx.activePlayers.map((p) => p.id);
  const holder = pickRandomHolder(aliveIds, null);
  state.phase = 'playing';
  state.roundId = `mp-${crypto.randomUUID().slice(0, 8)}`;
  state.alivePlayerIds = aliveIds;
  state.eliminatedOrder = [];
  state.currentHolderId = holder;
  state.previousHolderId = null;
  state.turnDurationMs = INITIAL_TURN_MS;
  state.turnStartedAt = ctx.now;
  state.turnEndsAt = ctx.now + INITIAL_TURN_MS;
  state.usedWords = [];
  state.lastEvent = null;
  state.survivorWinners = undefined;
  state.roundOverEndsAt = 0;
  return true;
}
