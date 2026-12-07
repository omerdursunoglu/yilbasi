import crypto from 'node:crypto';
import {
  DEFAULT_GAME_SETTINGS,
  GAME_CATALOG,
  type CommonMindGroupPublic,
  type CommonMindPublicState,
  type CommonMindSettings,
  type PendingModerationItem,
} from '@yilbasi/shared';
import { loadGameDataPools, shuffleArray, type PromptItem } from '../data/loader.js';
import { normalizeForComparison } from '../security/sanitizer.js';
import {
  adjustSimplePhaseTimers,
  applyTimerAdjustment,
  computeEndsAt,
  type GameModule,
  type GameRuntimeContext,
} from './GameModule.js';

function getSettings(state: CommonMindInternalState): CommonMindSettings {
  return state.settings ?? DEFAULT_GAME_SETTINGS['common-mind'];
}

interface CommonMindAnswerEntry {
  playerId: string;
  text: string;
  normalized: string;
  status: 'pending-mod' | 'approved' | 'rejected';
  modItemId?: string;
}

interface CommonMindGroupInternal {
  groupId: string;
  displayText: string;
  normalizedKey: string;
  playerIds: string[];
  pointsEach: number;
  isWinningGroup: boolean;
}

export interface CommonMindInternalState {
  gameId: 'common-mind';
  phase: 'answering' | 'review' | 'reveal' | 'finished';
  settings: CommonMindSettings;
  prompts: PromptItem[];
  roundIndex: number;
  roundId: string;
  startedAt: number;
  endsAt: number | null;
  answersByPlayer: Record<string, CommonMindAnswerEntry>;
  groups: CommonMindGroupInternal[];
  participants: string[];
}

export const commonMindModule: GameModule<CommonMindInternalState> = {
  id: 'common-mind',
  meta: GAME_CATALOG['common-mind'],

  createInitialState(ctx, options) {
    const settings: CommonMindSettings =
      options?.settings &&
      'answeringDurationSec' in options.settings &&
      'reviewDurationSec' in options.settings
        ? { ...options.settings }
        : { ...DEFAULT_GAME_SETTINGS['common-mind'] };
    const pools = loadGameDataPools();
    const prompts = shuffleArray(pools.commonMind).slice(0, settings.rounds);

    return {
      gameId: 'common-mind',
      phase: 'answering',
      settings,
      prompts,
      roundIndex: 0,
      roundId: `cm-${crypto.randomUUID().slice(0, 8)}`,
      startedAt: ctx.now,
      endsAt: computeEndsAt(ctx.now, settings.answeringDurationSec),
      answersByPlayer: {},
      groups: [],
      participants: ctx.activePlayers.map((p) => p.id),
    };
  },

  handlePlayerAction(ctx, state, playerId, action) {
    if (action.kind !== 'common-mind:submit') {
      return { accepted: false, message: 'Bu oyun için geçersiz işlem.' };
    }
    if (state.phase !== 'answering' || action.roundId !== state.roundId) {
      return { accepted: false, silent: true };
    }
    // Race-condition koruması: aynı roundId için tek cevap hakkı
    if (state.answersByPlayer[playerId]) {
      return { accepted: false, silent: true };
    }

    const check = ctx.validateText(action.text, { minLength: 1, maxLength: 60 });
    if (!check.ok) {
      return { accepted: false, message: check.reasons[0] ?? 'Geçersiz cevap.' };
    }

    const normalized = normalizeForComparison(check.sanitized);
    if (!normalized) {
      return { accepted: false, message: 'Lütfen anlamlı bir metin yazın.' };
    }

    if (!state.participants.includes(playerId)) {
      state.participants.push(playerId);
    }
    ctx.markPlayerAction(playerId);

    if (ctx.safeModeEnabled) {
      const modItemId = ctx.enqueueModeration({
        playerId,
        nickname: ctx.getPlayerNickname(playerId),
        gameId: 'common-mind',
        roundId: state.roundId,
        kind: 'common-mind-answer',
        text: check.sanitized,
      });
      state.answersByPlayer[playerId] = {
        playerId,
        text: check.sanitized,
        normalized,
        status: 'pending-mod',
        modItemId,
      };
    } else {
      state.answersByPlayer[playerId] = {
        playerId,
        text: check.sanitized,
        normalized,
        status: 'approved',
      };
    }

    return { accepted: true };
  },

  handleModAction(ctx, state, action) {
    if (action.kind === 'common-mind:merge-groups') {
      if (state.phase !== 'review' || action.roundId !== state.roundId) {
        return { accepted: false, message: 'Birleştirme yalnızca inceleme aşamasında yapılabilir.' };
      }
      if (action.sourceGroupId === action.targetGroupId) {
        return { accepted: false, message: 'Aynı grup birleştirilemez.' };
      }

      const sourceIdx = state.groups.findIndex((g) => g.groupId === action.sourceGroupId);
      const target = state.groups.find((g) => g.groupId === action.targetGroupId);
      if (sourceIdx === -1 || !target) {
        return { accepted: false, message: 'Grup bulunamadı.' };
      }

      const source = state.groups[sourceIdx]!;
      for (const pid of source.playerIds) {
        if (!target.playerIds.includes(pid)) {
          target.playerIds.push(pid);
        }
      }
      state.groups.splice(sourceIdx, 1);
      state.groups.sort((a, b) => b.playerIds.length - a.playerIds.length);
      return { accepted: true };
    }

    if (action.kind === 'common-mind:finalize') {
      if (state.phase === 'review' && action.roundId === state.roundId) {
        finalizeAndRevealCommonMind(ctx, state);
        return { accepted: true };
      }
      return { accepted: false, message: 'Tur inceleme aşamasında değil.' };
    }

    return { accepted: false, message: 'Geçersiz moderatör işlemi.' };
  },

  onModerateItem(_ctx, state, item: PendingModerationItem, decision) {
    const entry = state.answersByPlayer[item.playerId];
    if (!entry || entry.modItemId !== item.id) return;
    entry.status = decision === 'approve' ? 'approved' : 'rejected';
  },

  onTick(ctx, state) {
    if (state.phase === 'finished') return false;
    const settings = getSettings(state);

    if (state.phase === 'answering') {
      const entries = Object.values(state.answersByPlayer);
      const hasPending = entries.some((e) => e.status === 'pending-mod');
      const activeIds = ctx.activePlayers.map((p) => p.id);
      const allAnswered =
        settings.autoAdvanceOnAllDone &&
        activeIds.length > 0 &&
        activeIds.every((id) => Boolean(state.answersByPlayer[id]));

      if (allAnswered && !hasPending) {
        buildGroupsAndEnterReview(ctx, state);
        return true;
      }
      if (state.endsAt !== null) {
        if (ctx.now >= state.endsAt && !hasPending) {
          buildGroupsAndEnterReview(ctx, state);
          return true;
        }
        if (ctx.now >= state.endsAt + 20_000) {
          buildGroupsAndEnterReview(ctx, state);
          return true;
        }
      }
      return false;
    }

    if (state.phase === 'review' && state.endsAt !== null && ctx.now >= state.endsAt) {
      finalizeAndRevealCommonMind(ctx, state);
      return true;
    }

    if (state.phase === 'reveal' && state.endsAt !== null && ctx.now >= state.endsAt) {
      return nextRoundOrFinish(ctx, state);
    }

    return false;
  },

  advanceNextStep(ctx, state) {
    if (state.phase === 'answering') {
      buildGroupsAndEnterReview(ctx, state);
      return true;
    }
    if (state.phase === 'review') {
      finalizeAndRevealCommonMind(ctx, state);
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
    if ('answeringDurationSec' in settings && 'reviewDurationSec' in settings) {
      state.settings = { ...settings };
    }
  },

  wipeUserTexts(state) {
    state.answersByPlayer = {};
    state.groups = [];
    state.phase = 'finished';
  },

  getPublicState(state, viewerPlayerId) {
    const promptItem = state.prompts[state.roundIndex] ?? state.prompts[0]!;
    const entries = Object.values(state.answersByPlayer);
    const pendingModerationCount = entries.filter((e) => e.status === 'pending-mod').length;
    const myEntry = viewerPlayerId ? state.answersByPlayer[viewerPlayerId] : undefined;

    const groupsPublic: CommonMindGroupPublic[] =
      state.phase === 'review' || state.phase === 'reveal' || state.phase === 'finished'
        ? state.groups.map((g) => ({
            groupId: g.groupId,
            displayText: g.displayText,
            count: g.playerIds.length,
            playerNicknames: state.phase === 'review' ? [] : g.playerIds,
            pointsEach: g.pointsEach,
            isWinningGroup: g.isWinningGroup,
          }))
        : [];

    const out: CommonMindPublicState = {
      gameId: 'common-mind',
      phase: state.phase,
      roundId: state.roundId,
      roundNumber: state.roundIndex + 1,
      totalRounds: state.prompts.length,
      prompt: promptItem.prompt,
      startedAt: state.startedAt,
      endsAt: state.endsAt,
      submittedPlayerIds: Object.keys(state.answersByPlayer),
      pendingModerationCount,
      myAnswerStatus: myEntry ? myEntry.status : 'none',
      myAnswerText: myEntry && myEntry.status !== 'rejected' ? myEntry.text : null,
      groups: groupsPublic,
    };

    return out;
  },
};

export function enrichCommonMindNicknames(
  pub: CommonMindPublicState,
  getNickname: (id: string) => string
): CommonMindPublicState {
  if (pub.phase === 'reveal' || pub.phase === 'finished') {
    pub.groups = pub.groups.map((g) => ({
      ...g,
      playerNicknames: g.playerNicknames.map((id) => getNickname(id)),
    }));
  }
  return pub;
}

function buildGroupsAndEnterReview(
  ctx: GameRuntimeContext,
  state: CommonMindInternalState
): void {
  ctx.clearModerationForRound(state.roundId);
  const grouped = new Map<string, CommonMindGroupInternal>();

  for (const entry of Object.values(state.answersByPlayer)) {
    if (entry.status !== 'approved') continue;
    const existing = grouped.get(entry.normalized);
    if (existing) {
      existing.playerIds.push(entry.playerId);
    } else {
      grouped.set(entry.normalized, {
        groupId: `grp-${crypto.randomUUID().slice(0, 6)}`,
        displayText: entry.text,
        normalizedKey: entry.normalized,
        playerIds: [entry.playerId],
        pointsEach: 0,
        isWinningGroup: false,
      });
    }
  }

  state.groups = Array.from(grouped.values()).sort(
    (a, b) => b.playerIds.length - a.playerIds.length
  );

  if (state.groups.length === 0) {
    state.phase = 'reveal';
    state.startedAt = ctx.now;
    state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
    ctx.onRoundFinished(`common-mind-round-${state.roundIndex + 1}`, []);
    return;
  }

  state.phase = 'review';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).reviewDurationSec);
}

function finalizeAndRevealCommonMind(
  ctx: GameRuntimeContext,
  state: CommonMindInternalState
): void {
  const maxCount = state.groups.reduce((max, g) => Math.max(max, g.playerIds.length), 0);
  const roundParticipants: string[] = [];

  for (const grp of state.groups) {
    const count = grp.playerIds.length;
    const isWinner = maxCount > 0 && count === maxCount;
    grp.isWinningGroup = isWinner;

    const pointsEach = isWinner
      ? 100 + count * 20
      : count >= 2
        ? 40 + count * 10
        : 10;
    grp.pointsEach = pointsEach;

    for (const pid of grp.playerIds) {
      roundParticipants.push(pid);
      ctx.awardPoints(pid, pointsEach, true);
    }
  }

  state.phase = 'reveal';
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).revealDurationSec);
  ctx.onRoundFinished(`common-mind-round-${state.roundIndex + 1}`, roundParticipants);
}

function nextRoundOrFinish(
  ctx: GameRuntimeContext,
  state: CommonMindInternalState
): boolean {
  if (state.roundIndex + 1 >= state.prompts.length) {
    state.phase = 'finished';
    ctx.onGameFinished(state.participants);
    return true;
  }

  state.roundIndex += 1;
  state.phase = 'answering';
  state.roundId = `cm-${crypto.randomUUID().slice(0, 8)}`;
  state.startedAt = ctx.now;
  state.endsAt = computeEndsAt(ctx.now, getSettings(state).answeringDurationSec);
  state.answersByPlayer = {};
  state.groups = [];
  return true;
}
