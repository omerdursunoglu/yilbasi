import crypto from 'node:crypto';
import {
  ALLOWED_EMOJI_SET,
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type EmojiCipherPublicState,
  type EmojiCipherSettings,
  type PendingModerationItem,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type EmojiCipherItem } from '../data/loader.js';
import { isFuzzyAnswerMatch } from '../security/sanitizer.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: EmojiCipherInternalState): EmojiCipherSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['emoji-cipher'];
}

export interface EmojiCipherInternalState {
  gameId: 'emoji-cipher';
  phase: 'narrator-picking' | 'guessing' | 'reveal' | 'finished';
  settings: EmojiCipherSettings;
  items: EmojiCipherItem[];
  roundIndex: number;
  roundId: string;
  narratorId: string;
  usedNarrators: string[];
  emojis: string[];
  startedAt: number;
  endsAt: number | null;
  solvedOrder: Array<{ playerId: string; points: number; at: number }>;
  lastGuessAtByPlayer: Record<string, number>;
  recentGuesses: Array<{
    id: string;
    playerId: string;
    nickname: string;
    text: string;
    isCorrect: boolean;
  }>;
  narratorPoints: number;
  participants: string[];
}

function pickNextNarrator(ctx: GameRuntimeContext, usedNarrators: string[]): string {
  const candidates = ctx.activePlayers.filter((p) => !usedNarrators.includes(p.id));
  const pool = candidates.length > 0 ? candidates : ctx.activePlayers;
  const picked = shuffleArray(pool)[0];
  return picked?.id ?? usedNarrators[0] ?? 'unknown';
}

export const emojiCipherModule: GameModule<EmojiCipherInternalState> = {
  id: 'emoji-cipher',
  meta: GAME_CATALOG['emoji-cipher'],

  createInitialState(ctx, options) {
    const settings: EmojiCipherSettings =
      options?.settings && 'pickEmojisDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['emoji-cipher'] };
    const pools = loadGameDataPools();
    const items = shuffleArray(pools.emojiCipher).slice(0, settings.rounds);
    const narratorId = pickNextNarrator(ctx, []);

    return {
      gameId: 'emoji-cipher',
      phase: 'narrator-picking',
      settings,
      items,
      roundIndex: 0,
      roundId: `ec-${crypto.randomUUID().slice(0, 8)}`,
      narratorId,
      usedNarrators: [narratorId],
      emojis: [],
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.pickEmojisDurationSec),
      solvedOrder: [],
      lastGuessAtByPlayer: {},
      recentGuesses: [],
      narratorPoints: 0,
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'emoji-cipher:set-emojis') {
      if (state.phase !== 'narrator-picking' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (playerId !== state.narratorId) {
        return { accepted: false, message: 'Sadece bu turun anlatıcısı emoji seçebilir.' };
      }
      // Race-condition koruması: emojiler bir kez ayarlanabilir
      if (state.emojis.length > 0) {
        return { accepted: false, silent: true };
      }

      const validEmojis = action.emojis.filter((e) => ALLOWED_EMOJI_SET.has(e));
      if (validEmojis.length === 0 || validEmojis.length > 5) {
        return { accepted: false, message: 'Lütfen listeden 1 ile 5 arası emoji seçin.' };
      }

      state.emojis = validEmojis;
      state.phase = 'guessing';
      state.startedAt = ctx.now;
      state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);
      return { accepted: true };
    }

    if (action.kind === 'emoji-cipher:guess') {
      if (state.phase !== 'guessing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      if (playerId === state.narratorId) {
        return { accepted: false, message: 'Anlatıcı kendi sorusunu tahmin edemez.' };
      }
      // Zaten doğru bilmiş oyuncunun tekrar gönderimi sessizce reddedilir
      if (state.solvedOrder.some((s) => s.playerId === playerId)) {
        return { accepted: false, silent: true };
      }

      const lastAt = state.lastGuessAtByPlayer[playerId] ?? 0;
      if (ctx.now - lastAt < 800) {
        return { accepted: false, silent: true };
      }
      state.lastGuessAtByPlayer[playerId] = ctx.now;

      const check = ctx.validateText(action.text, { minLength: 1, maxLength: 80 });
      if (!check.ok) {
        return { accepted: false, message: check.reasons[0] ?? 'Geçersiz tahmin.' };
      }

      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      const target = state.items[state.roundIndex]!;
      const isCorrect = isFuzzyAnswerMatch(check.sanitized, target.title, target.aliases);

      if (isCorrect) {
        const orderIndex = state.solvedOrder.length;
        const points = orderIndex === 0 ? 150 : orderIndex === 1 ? 120 : orderIndex === 2 ? 100 : 80;
        state.solvedOrder.push({ playerId, points, at: ctx.now });
        state.recentGuesses.unshift({
          id: `eg-${crypto.randomUUID().slice(0, 6)}`,
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          text: 'Doğru tahmin etti!',
          isCorrect: true,
        });
        state.recentGuesses = state.recentGuesses.slice(0, 12);
        return { accepted: true };
      }

      // Yanlış tahminler: Güvenli Mod AÇIKSA moderatör onayından geçmeden genel akışa düşmez
      if (ctx.safeModeEnabled) {
        ctx.enqueueModeration({
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          gameId: 'emoji-cipher',
          roundId: state.roundId,
          kind: 'emoji-guess',
          text: check.sanitized,
        });
      } else {
        state.recentGuesses.unshift({
          id: `eg-${crypto.randomUUID().slice(0, 6)}`,
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          text: check.sanitized,
          isCorrect: false,
        });
        state.recentGuesses = state.recentGuesses.slice(0, 12);
      }

      return { accepted: true, message: 'Tam değil, tekrar dene!' };
    }

    return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
  },

  handleModAction() {
    return { accepted: false, message: 'Geçersiz moderatör işlemi.' };
  },

  onModerateItem(_ctx, state, item: PendingModerationItem, decision) {
    if (decision !== 'approve' || state.phase !== 'guessing' || item.roundId !== state.roundId) {
      return;
    }
    state.recentGuesses.unshift({
      id: `eg-${crypto.randomUUID().slice(0, 6)}`,
      playerId: item.playerId,
      nickname: item.nickname,
      text: item.text,
      isCorrect: false,
    });
    state.recentGuesses = state.recentGuesses.slice(0, 12);
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'narrator-picking' && state.endsAt !== null && ctx.now >= state.endsAt) {
      // Anlatıcı emoji seçmezse turu kapatıp sonraki anlatıcıya geç
      revealRound(ctx, state);
      return true;
    }

    if (state.phase === 'guessing') {
      const guessers = ctx.activePlayers.filter((p) => p.id !== state.narratorId);
      const allSolved =
        settings.autoAdvanceOnAllDone &&
        guessers.length > 0 &&
        guessers.every((g) => state.solvedOrder.some((s) => s.playerId === g.id));
      if (allSolved || (state.endsAt !== null && ctx.now >= state.endsAt)) {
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
    if (state.phase === 'narrator-picking' || state.phase === 'guessing') {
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
    if ('pickEmojisDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts(state) {
    state.recentGuesses = [];
  },

  getPublicState(state, viewerPlayerId) {
    const item = state.items[state.roundIndex] ?? state.items[0]!;
    const isNarrator = viewerPlayerId !== null && viewerPlayerId === state.narratorId;
    const isReveal = state.phase === 'reveal' || state.phase === 'finished';

    const out: EmojiCipherPublicState = {
      gameId: 'emoji-cipher',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.items.length,
      narratorId: state.narratorId,
      narratorNickname: state.narratorId,
      categoryLabel: item.categoryLabel,
      emojis: state.emojis,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      // KRİTİK ANTI-CHEAT: Gizli kelime sadece anlatıcıya veya tur bitiminde gönderilir!
      secretTargetForNarrator:
        isNarrator || isReveal ? { title: item.title, hint: item.hint } : null,
      solvedPlayerIds: state.solvedOrder.map((s) => s.playerId),
      mySolved:
        viewerPlayerId !== null && state.solvedOrder.some((s) => s.playerId === viewerPlayerId),
      recentGuesses: state.recentGuesses.map((g) => ({
        id: g.id,
        nickname: g.nickname,
        text: g.text,
        isCorrect: g.isCorrect,
      })),
    };

    if (isReveal) {
      out.reveal = {
        title: item.title,
        categoryLabel: item.categoryLabel,
        solvedBy: state.solvedOrder.map((s) => ({
          playerId: s.playerId,
          nickname: s.playerId,
          points: s.points,
        })),
        narratorPoints: state.narratorPoints,
      };
    }

    return out;
  },
};

export function enrichEmojiCipherNicknames(
  pub: EmojiCipherPublicState,
  getNickname: (id: string) => string
): EmojiCipherPublicState {
  pub.narratorNickname = getNickname(pub.narratorId);
  if (pub.reveal) {
    pub.reveal.solvedBy = pub.reveal.solvedBy.map((s) => ({
      ...s,
      nickname: getNickname(s.playerId),
    }));
  }
  return pub;
}

function revealRound(ctx: GameRuntimeContext, state: EmojiCipherInternalState): void {
  ctx.clearModerationForRound(state.roundId);
  const roundParticipants = [state.narratorId];

  for (const s of state.solvedOrder) {
    roundParticipants.push(s.playerId);
    ctx.awardPoints(s.playerId, s.points, true);
  }

  const narratorPts = Math.min(160, state.solvedOrder.length * 40);
  state.narratorPoints = narratorPts;
  if (state.emojis.length > 0) {
    ctx.awardPoints(state.narratorId, narratorPts, true);
  }

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
  ctx.onRoundFinished(`emoji-cipher-round-${state.roundIndex + 1}`, roundParticipants);
}

function nextRoundOrFinish(
  ctx: GameRuntimeContext,
  state: EmojiCipherInternalState
): boolean {
  if (state.roundIndex + 1 >= state.items.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  const narratorId = pickNextNarrator(ctx, state.usedNarrators);
  state.narratorId = narratorId;
  state.usedNarrators.push(narratorId);
  state.phase = 'narrator-picking';
  state.roundId = `ec-${crypto.randomUUID().slice(0, 8)}`;
  state.emojis = [];
  state.solvedOrder = [];
  state.lastGuessAtByPlayer = {};
  state.recentGuesses = [];
  state.narratorPoints = 0;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).pickEmojisDurationSec);
  return true;
}
