import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type MidnightPanicPublicState,
  type MidnightPanicSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type MidnightPanicItem } from '../data/loader.js';
import { normalizeForComparison } from '../security/sanitizer.js';
import {
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: MidnightPanicInternalState): MidnightPanicSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['midnight-panic'];
}

function getEffectiveMinTurnMs(settings: MidnightPanicSettings): number {
  return Math.min(settings.initialTurnSec * 1000, settings.minTurnSec * 1000);
}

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
  settings: MidnightPanicSettings;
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
  roundOverStartedAt: number;
  roundOverEndsAt: number | null;
}

function pickRandomHolder(aliveIds: string[], excludeId: string | null): string | null {
  const pool = aliveIds.filter((id) => id !== excludeId);
  const source = pool.length > 0 ? pool : aliveIds;
  return shuffleArray(source)[0] ?? null;
}

export const midnightPanicModule: GameModule<MidnightPanicInternalState> = {
  id: 'midnight-panic',
  meta: GAME_CATALOG['midnight-panic'],

  createInitialState(ctx, options) {
    const settings: MidnightPanicSettings =
      options?.settings && 'initialTurnSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['midnight-panic'] };
    const pools = loadGameDataPools();
    const items = shuffleArray(pools.midnightPanic).slice(0, settings.rounds);
    const aliveIds = ctx.activePlayers.map((p) => p.id);
    const holder = pickRandomHolder(aliveIds, null);
    const initialTurnMs = settings.initialTurnSec * 1000;

    return {
      gameId: 'midnight-panic',
      phase: 'playing',
      settings,
      items,
      roundIndex: 0,
      roundId: `mp-${crypto.randomUUID().slice(0, 8)}`,
      alivePlayerIds: aliveIds,
      eliminatedOrder: [],
      currentHolderId: holder,
      previousHolderId: null,
      turnStartedAt: ctx.now,
      turnEndsAt: ctx.now + initialTurnMs,
      turnDurationMs: initialTurnMs,
      usedWords: [],
      lastEvent: null,
      participants: [...aliveIds],
      roundOverStartedAt: 0,
      roundOverEndsAt: null,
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

    const settings = getSettings(state);
    const minTurnMs = getEffectiveMinTurnMs(settings);
    const nextHolder = pickRandomHolder(state.alivePlayerIds, playerId);
    state.previousHolderId = playerId;
    state.currentHolderId = nextHolder;
    state.turnDurationMs = Math.max(minTurnMs, state.turnDurationMs - settings.stepDecreaseMs);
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

        const settings = getSettings(state);
        const minTurnMs = getEffectiveMinTurnMs(settings);
        const nextHolder = pickRandomHolder(state.alivePlayerIds, explodedId);
        state.currentHolderId = nextHolder;
        state.turnDurationMs = Math.max(minTurnMs, state.turnDurationMs);
        state.turnStartedAt = ctx.now;
        state.turnEndsAt = ctx.now + state.turnDurationMs;
        return true;
      }
      return false;
    }

    if (
      state.phase === 'round-over' &&
      state.roundOverEndsAt !== null &&
      state.roundOverEndsAt > 0 &&
      ctx.now >= state.roundOverEndsAt
    ) {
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
    if (state.roundOverStartedAt > 0) {
      state.roundOverStartedAt += pausedDurationMs;
    }
    if (state.roundOverEndsAt !== null && state.roundOverEndsAt > 0) {
      state.roundOverEndsAt += pausedDurationMs;
    }
  },

  adjustActiveTimer(state, now, opts) {
    if (state.phase === 'finished') return false;
    if (state.phase === 'playing') {
      if (opts.makeManual) {
        return false;
      }
      const res = applyTimerAdjustment(state.turnEndsAt, now, opts);
      if (res.changed && res.nextEndsAt !== null) {
        state.turnEndsAt = res.nextEndsAt;
      }
      return res.changed;
    }
    if (state.phase === 'round-over') {
      const res = applyTimerAdjustment(state.roundOverEndsAt ?? null, now, opts);
      if (res.changed) {
        state.roundOverEndsAt = res.nextEndsAt;
      }
      return res.changed;
    }
    return false;
  },

  updateSettings(state, settings) {
    if ('initialTurnSec' in settings) {
      state.settings = { ...settings };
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
      roundOverEndsAt: state.roundOverEndsAt ?? null,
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
  state.roundOverStartedAt = ctx.now;
  state.roundOverEndsAt = computeEndsAt(ctx.now, getSettings(state).roundOverDurationSec);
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

  const settings = getSettings(state);
  const initialTurnMs = settings.initialTurnSec * 1000;
  state.roundIndex += 1;
  const aliveIds = ctx.activePlayers.map((p) => p.id);
  const holder = pickRandomHolder(aliveIds, null);
  state.phase = 'playing';
  state.roundId = `mp-${crypto.randomUUID().slice(0, 8)}`;
  state.alivePlayerIds = aliveIds;
  state.eliminatedOrder = [];
  state.currentHolderId = holder;
  state.previousHolderId = null;
  state.turnDurationMs = initialTurnMs;
  state.turnStartedAt = ctx.now;
  state.turnEndsAt = ctx.now + initialTurnMs;
  state.usedWords = [];
  state.lastEvent = null;
  state.survivorWinners = undefined;
  state.roundOverStartedAt = 0;
  state.roundOverEndsAt = null;
  return true;
}
