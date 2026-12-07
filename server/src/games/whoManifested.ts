import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type PendingModerationItem,
  type WhoManifestedPublicState,
  type WhoManifestedSettings,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray } from '../data/loader.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: WhoManifestedInternalState): WhoManifestedSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['who-manifested'];
}

export interface ManifestEntry {
  manifestId: string;
  authorId: string;
  text: string;
  status: 'pending-mod' | 'approved' | 'rejected';
  modItemId?: string;
}

export interface WhoManifestedInternalState {
  gameId: 'who-manifested';
  phase: 'collecting' | 'guessing' | 'reveal' | 'finished';
  settings: WhoManifestedSettings;
  roundId: string;
  prompt: string;
  startedAt: number;
  endsAt: number | null;
  entriesByPlayer: Record<string, ManifestEntry>;
  approvedQueue: ManifestEntry[];
  currentIndex: number;
  votes: Record<string, string>; // voterPlayerId -> guessedAuthorId
  participants: string[];
  lastReveal?: WhoManifestedPublicState['reveal'];
}

export const whoManifestedModule: GameModule<WhoManifestedInternalState> = {
  id: 'who-manifested',
  meta: GAME_CATALOG['who-manifested'],

  createInitialState(ctx, options) {
    const settings: WhoManifestedSettings =
      options?.settings && 'collectDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['who-manifested'] };
    const pools = loadGameDataPools();
    const promptItem = shuffleArray(pools.whoManifested)[0]!;

    return {
      gameId: 'who-manifested',
      phase: 'collecting',
      settings,
      roundId: `wm-${crypto.randomUUID().slice(0, 8)}`,
      prompt: promptItem.prompt,
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.collectDurationSec),
      entriesByPlayer: {},
      approvedQueue: [],
      currentIndex: 0,
      votes: {},
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind === 'who-manifested:submit') {
      if (state.phase !== 'collecting' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      // Race-condition koruması: aynı roundId için 1 manifest hakkı
      if (state.entriesByPlayer[playerId]) {
        return { accepted: false, silent: true };
      }

      const check = ctx.validateText(action.text, { minLength: 2, maxLength: 160 });
      if (!check.ok) {
        return { accepted: false, message: check.reasons[0] ?? 'Geçersiz metin.' };
      }

      const manifestId = `mf-${crypto.randomUUID().slice(0, 8)}`;
      if (!state.participants.includes(playerId)) {
        state.participants.push(playerId);
      }
      ctx.markPlayerAction(playerId);

      if (ctx.safeModeEnabled) {
        const modItemId = ctx.enqueueModeration({
          playerId,
          nickname: ctx.getPlayerNickname(playerId),
          gameId: 'who-manifested',
          roundId: state.roundId,
          kind: 'manifest',
          text: check.sanitized,
        });
        state.entriesByPlayer[playerId] = {
          manifestId,
          authorId: playerId,
          text: check.sanitized,
          status: 'pending-mod',
          modItemId,
        };
      } else {
        const entry: ManifestEntry = {
          manifestId,
          authorId: playerId,
          text: check.sanitized,
          status: 'approved',
        };
        state.entriesByPlayer[playerId] = entry;
      }

      return { accepted: true };
    }

    if (action.kind === 'who-manifested:vote') {
      if (state.phase !== 'guessing' || action.roundId !== state.roundId) {
        return { accepted: false, silent: true };
      }
      const current = state.approvedQueue[state.currentIndex];
      if (!current || current.manifestId !== action.manifestId) {
        return { accepted: false, silent: true };
      }
      if (state.votes[playerId]) {
        return { accepted: false, silent: true };
      }

      state.votes[playerId] = action.authorId;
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
    const entry = state.entriesByPlayer[item.playerId];
    if (!entry || entry.modItemId !== item.id) return;
    entry.status = decision === 'approve' ? 'approved' : 'rejected';
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'collecting') {
      const entries = Object.values(state.entriesByPlayer);
      const hasPending = entries.some((e) => e.status === 'pending-mod');
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allSubmitted =
        settings.autoAdvanceOnAllDone &&
        activeIds.length > 0 &&
        activeIds.every((id) => Boolean(state.entriesByPlayer[id]));

      if (allSubmitted && !hasPending) {
        startGuessingPhase(ctx, state);
        return true;
      }
      if (state.endsAt !== null) {
        if (ctx.now >= state.endsAt && !hasPending) {
          startGuessingPhase(ctx, state);
          return true;
        }
        // Süre doldu ama hala bekleyen ön-onay varsa Ece'nin onaylaması için ekstra pencere bekle;
        // 20 sn daha geçerse bekleyenleri kapatıp devam et.
        if (ctx.now >= state.endsAt + 20_000) {
          startGuessingPhase(ctx, state);
          return true;
        }
      }
      return false;
    }

    if (state.phase === 'guessing') {
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allVoted =
        settings.autoAdvanceOnAllDone &&
        activeIds.length > 0 &&
        activeIds.every((id) => Boolean(state.votes[id]));
      if (allVoted || (state.endsAt !== null && ctx.now >= state.endsAt)) {
        revealCurrentManifest(ctx, state);
        return true;
      }
      return false;
    }

    if (state.phase === 'reveal' && state.endsAt !== null && ctx.now >= state.endsAt) {
      return nextManifestOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'collecting') {
      startGuessingPhase(ctx, state);
      return true;
    }
    if (state.phase === 'guessing') {
      revealCurrentManifest(ctx, state);
      return true;
    }
    if (state.phase === 'reveal') {
      return nextManifestOrFinish(ctx, state);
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
    if ('collectDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts(state) {
    state.entriesByPlayer = {};
    state.approvedQueue = [];
    state.votes = {};
    state.lastReveal = undefined;
    state.phase = 'finished';
  },

  getPublicState(state, viewerPlayerId) {
    const entries = Object.values(state.entriesByPlayer);
    const pendingModerationCount = entries.filter((e) => e.status === 'pending-mod').length;
    const myEntry = viewerPlayerId ? state.entriesByPlayer[viewerPlayerId] : undefined;
    const current = state.approvedQueue[state.currentIndex] ?? null;

    const candidates = Array.from(
      new Map(
        [
          ...ctxCandidatesFromEntries(state),
        ].map((c) => [c.id, c])
      ).values()
    );

    const base: WhoManifestedPublicState = {
      gameId: 'who-manifested',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.phase === 'collecting' ? 1 : state.currentIndex + 1,
      prompt: state.prompt,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.entriesByPlayer),
      pendingModerationCount,
      myManifestStatus: myEntry ? myEntry.status : 'none',
      myManifestText: myEntry && myEntry.status !== 'rejected' ? myEntry.text : null,
      // KRİTİK ANTI-CHEAT: authorId asla tahmin fazında gönderilmez!
      currentManifest:
        (state.phase === 'guessing' || state.phase === 'reveal') && current
          ? {
              manifestId: current.manifestId,
              text: current.text,
              index: state.currentIndex + 1,
              total: state.approvedQueue.length,
              candidates,
            }
          : null,
      votedPlayerIds: Object.keys(state.votes),
      myVoteAuthorId: viewerPlayerId ? state.votes[viewerPlayerId] ?? null : null,
    };

    if (state.phase === 'reveal' && state.lastReveal) {
      base.reveal = state.lastReveal;
    }

    return base;
  },
};

function ctxCandidatesFromEntries(state: WhoManifestedInternalState): Array<{ id: string; nickname: string }> {
  // Candidates list uses stored player ids; RoomManager merges live nicknames cleanly in state or we keep nicknames when building
  return state.approvedQueue.map((e) => ({
    id: e.authorId,
    nickname: e.authorId, // Replaced by RoomManager enrichment or stored below
  }));
}

export function enrichWhoManifestedCandidates(
  pub: WhoManifestedPublicState,
  getNickname: (id: string) => string,
  activePlayerIds: string[]
): WhoManifestedPublicState {
  if (!pub.currentManifest) return pub;
  const uniqueIds = Array.from(
    new Set([...activePlayerIds, ...pub.currentManifest.candidates.map((c) => c.id)])
  );
  pub.currentManifest.candidates = uniqueIds
    .map((id) => ({ id, nickname: getNickname(id) }))
    .sort((a, b) => a.nickname.localeCompare(b.nickname, 'tr'));
  return pub;
}

function startGuessingPhase(ctx: GameRuntimeContext, state: WhoManifestedInternalState): void {
  ctx.clearModerationForRound(state.roundId);
  const approved = Object.values(state.entriesByPlayer).filter((e) => e.status === 'approved');
  state.approvedQueue = shuffleArray(approved);
  state.currentIndex = 0;

  if (state.approvedQueue.length === 0) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return;
  }

  state.phase = 'guessing';
  state.roundId = `wmg-${crypto.randomUUID().slice(0, 8)}`;
  state.votes = {};
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
}

function revealCurrentManifest(ctx: GameRuntimeContext, state: WhoManifestedInternalState): void {
  const current = state.approvedQueue[state.currentIndex];
  if (!current) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return;
  }

  const voteCounts = new Map<string, number>();
  const correctGuessers: string[] = [];
  const roundParticipants = [current.authorId, ...Object.keys(state.votes)];

  for (const [voterId, guessedAuthorId] of Object.entries(state.votes)) {
    voteCounts.set(guessedAuthorId, (voteCounts.get(guessedAuthorId) ?? 0) + 1);
    if (voterId !== current.authorId && guessedAuthorId === current.authorId) {
      correctGuessers.push(voterId);
      ctx.awardPoints(voterId, 100, true);
    } else {
      ctx.awardPoints(voterId, 0, true);
    }
  }

  // Kimseye yakalanmayan manifest sahibi Gizem Bonusu kazanır
  const mysteryBonusAwarded = correctGuessers.length === 0;
  if (mysteryBonusAwarded) {
    ctx.awardPoints(current.authorId, 120, true);
  } else {
    ctx.awardPoints(current.authorId, 30, true);
  }

  const voteBreakdown = Array.from(voteCounts.entries())
    .map(([candidateId, count]) => ({
      candidateId,
      candidateNickname: ctx.getPlayerNickname(candidateId),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  state.lastReveal = {
    manifestId: current.manifestId,
    text: current.text,
    authorId: current.authorId,
    authorNickname: ctx.getPlayerNickname(current.authorId),
    correctGuesserIds: correctGuessers,
    mysteryBonusAwarded,
    voteBreakdown,
  };

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
  ctx.onRoundFinished(`who-manifested-item-${state.currentIndex + 1}`, roundParticipants);
}

function nextManifestOrFinish(
  ctx: GameRuntimeContext,
  state: WhoManifestedInternalState
): boolean {
  if (state.currentIndex + 1 >= state.approvedQueue.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.currentIndex += 1;
  state.phase = 'guessing';
  state.roundId = `wmg-${crypto.randomUUID().slice(0, 8)}`;
  state.votes = {};
  state.lastReveal = undefined;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).guessDurationSec);
  return true;
}
