import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type CatchLyricsPublicState,
  type CatchLyricsSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type CatchLyricsItem } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
  type TimerAdjustOptions,
} from './GameModule.js';

function getSettings(state: CatchLyricsInternalState): CatchLyricsSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['catch-lyrics'];
}

function shuffleWordsNonTrivial(words: readonly string[]): string[] {
  if (words.length <= 1) return [...words];
  let attempt = shuffleArray(words);
  for (let i = 0; i < 5; i++) {
    if (attempt.some((w, idx) => w !== words[idx])) {
      return attempt;
    }
    attempt = shuffleArray(words);
  }
  return attempt;
}

interface CatchLyricsWinnerInternal {
  playerId: string;
  points: number;
  rank: number;
  elapsedMs: number;
}

export interface CatchLyricsInternalState {
  gameId: 'catch-lyrics';
  phase: 'playing' | 'reveal' | 'finished';
  settings: CatchLyricsSettings;
  items: CatchLyricsItem[];
  roundIndex: number;
  roundId: string;
  shuffledWords: string[];
  startedAt: number;
  endsAt: number | null;
  winners: CatchLyricsWinnerInternal[];
  participants: string[];
}

function finalizeReveal(ctx: GameRuntimeContext, state: CatchLyricsInternalState): void {
  const settings = getSettings(state);
  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.revealDurationSec);

  const roundParticipants = state.winners.map((w) => w.playerId);
  for (const id of roundParticipants) {
    if (!state.participants.includes(id)) {
      state.participants.push(id);
    }
  }
  ctx.onRoundFinished(`catch-lyrics-round-${state.roundIndex + 1}`, roundParticipants);
}

function advanceRoundOrFinish(ctx: GameRuntimeContext, state: CatchLyricsInternalState): void {
  const settings = getSettings(state);
  const nextIndex = state.roundIndex + 1;
  if (nextIndex >= state.items.length) {
    state.phase = 'finished';
    state.endsAt = null;
    ctx.onGameFinished(state.participants);
    return;
  }

  const nextItem = state.items[nextIndex]!;
  state.roundIndex = nextIndex;
  state.roundId = `cl-${crypto.randomUUID().slice(0, 8)}`;
  state.shuffledWords = shuffleWordsNonTrivial(nextItem.words);
  state.winners = [];
  state.phase = 'playing';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, settings.roundDurationSec);
}

export const catchLyricsModule: GameModule<CatchLyricsInternalState> = {
  id: 'catch-lyrics',
  meta: GAME_CATALOG['catch-lyrics'],

  createInitialState(ctx, options) {
    const settings: CatchLyricsSettings =
      options?.settings && 'roundDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['catch-lyrics'] };
    const pools = loadGameDataPools();
    const items = shuffleArray(pools.catchLyrics).slice(0, settings.rounds);
    const firstItem = items[0]!;

    return {
      gameId: 'catch-lyrics',
      phase: 'playing',
      settings,
      items,
      roundIndex: 0,
      roundId: `cl-${crypto.randomUUID().slice(0, 8)}`,
      shuffledWords: shuffleWordsNonTrivial(firstItem.words),
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.roundDurationSec),
      winners: [],
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'catch-lyrics:submit') {
      return { accepted: false, silent: true };
    }
    if (state.phase !== 'playing' || action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    if (state.winners.some((w) => w.playerId === playerId)) {
      return { accepted: false, message: 'Bu turu zaten tamamladın!' };
    }

    const item = state.items[state.roundIndex]!;
    if (action.indices.length !== item.words.length) {
      return { accepted: false, message: 'Tüm kelimeleri sıraya dizmelisin.' };
    }

    const seen = new Set<number>();
    for (const idx of action.indices) {
      if (idx < 0 || idx >= state.shuffledWords.length || seen.has(idx)) {
        return { accepted: false, message: 'Geçersiz kelime seçimi.' };
      }
      seen.add(idx);
    }

    const submittedWords = action.indices.map((idx) => state.shuffledWords[idx]!);
    const isCorrect = submittedWords.every(
      (w, idx) => w.toLocaleLowerCase('tr-TR') === item.words[idx]!.toLocaleLowerCase('tr-TR')
    );

    if (!state.participants.includes(playerId)) {
      state.participants.push(playerId);
    }
    ctx.markPlayerAction(playerId);

    if (!isCorrect) {
      return { accepted: false, message: 'Sıralama yanlış, tekrar dene!' };
    }

    const rank = state.winners.length + 1;
    const remainingSec =
      state.endsAt !== null ? Math.max(0, Math.ceil((state.endsAt - ctx.now) / 1000)) : 0;

    let points = 100 + remainingSec;
    if (rank === 1) points = 200;
    else if (rank === 2) points = 160;
    else if (rank === 3) points = 130;

    const elapsedMs = Math.max(0, ctx.now - state.startedAt);
    state.winners.push({ playerId, points, rank, elapsedMs });
    ctx.awardPoints(playerId, points, true);

    const settings = getSettings(state);
    if (
      settings.autoAdvanceOnAllDone &&
      ctx.activePlayers.length > 0 &&
      ctx.activePlayers.every((p) => state.winners.some((w) => w.playerId === p.id))
    ) {
      finalizeReveal(ctx, state);
    }

    return { accepted: true };
  },

  handleModAction() {
    return { accepted: false, silent: true };
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    if (state.endsAt === null || ctx.now < state.endsAt) return false;

    if (state.phase === 'playing') {
      finalizeReveal(ctx, state);
      return true;
    }

    if (state.phase === 'reveal') {
      advanceRoundOrFinish(ctx, state);
      return true;
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'finished') return false;
    if (state.phase === 'playing') {
      finalizeReveal(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      advanceRoundOrFinish(ctx, state);
      return true;
    }
    return false;
  },

  adjustTimersForPause(state, pausedDurationMs) {
    adjustSimplePhaseTimers(state, pausedDurationMs);
  },

  adjustActiveTimer(state, now, opts: TimerAdjustOptions) {
    const res = applyTimerAdjustment(state.endsAt, now, opts);
    if (res.changed) {
      state.endsAt = res.nextEndsAt;
    }
    return res.changed;
  },

  updateSettings(state, settings) {
    if ('roundDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts() {
    // Kullanıcı metni yok
  },

  getPublicState(state, viewerPlayerId, _isMod): CatchLyricsPublicState {
    const item = state.items[state.roundIndex]!;
    const isRevealOrDone = state.phase === 'reveal' || state.phase === 'finished';
    const myWin = viewerPlayerId
      ? state.winners.find((w) => w.playerId === viewerPlayerId) ?? null
      : null;

    return {
      gameId: 'catch-lyrics',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.items.length,
      context: item.context,
      shuffledWords: state.shuffledWords,
      wordCount: item.words.length,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      solvedPlayerIds: state.winners.map((w) => w.playerId),
      myResult: myWin
        ? {
            submitted: true,
            isCorrect: true,
            pointsAwarded: myWin.points,
            rank: myWin.rank,
          }
        : null,
      reveal: isRevealOrDone
        ? {
            correctPhrase: item.words.join(' '),
            context: item.context,
            winners: state.winners.map((w) => ({
              playerId: w.playerId,
              nickname: w.playerId,
              points: w.points,
              rank: w.rank,
              elapsedMs: w.elapsedMs,
            })),
          }
        : undefined,
    };
  },
};

export function enrichCatchLyricsNicknames(
  pub: CatchLyricsPublicState,
  getNickname: (playerId: string) => string
): CatchLyricsPublicState {
  if (!pub.reveal) return pub;
  return {
    ...pub,
    reveal: {
      ...pub.reveal,
      winners: pub.reveal.winners.map((w) => ({
        ...w,
        nickname: getNickname(w.playerId),
      })),
    },
  };
}
