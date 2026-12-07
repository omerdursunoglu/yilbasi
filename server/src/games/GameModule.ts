import type {
  AllGameSettings,
  GameActionInput,
  GameId,
  GameModuleMeta,
  GamePublicState,
  ManifestArenaCategory,
  ModActionInput,
  PendingModerationItem,
} from '@yilbasi/shared';
import type { ContentFilterResult } from '../security/sanitizer.js';

export interface ActivePlayerRef {
  id: string;
  nickname: string;
  joinedAt: number;
}

export interface GameRuntimeContext {
  now: number;
  safeModeEnabled: boolean;
  activePlayers: ActivePlayerRef[];
  getPlayerNickname: (playerId: string) => string;
  awardPoints: (playerId: string, delta: number, markParticipated?: boolean) => void;
  markPlayerAction: (playerId: string) => void;
  enqueueModeration: (item: Omit<PendingModerationItem, 'id' | 'createdAt'>) => string;
  clearModerationForRound: (roundId: string) => void;
  onRoundFinished: (reason: string, roundParticipantIds: string[]) => void;
  onGameFinished: (participantIds: string[]) => void;
  validateText: (
    raw: string,
    opts?: { minLength?: number; maxLength?: number }
  ) => ContentFilterResult;
}

export interface GameActionResult {
  accepted: boolean;
  silent?: boolean;
  message?: string;
}

export interface GameInitOptions {
  category?: ManifestArenaCategory;
  settings?: AllGameSettings[GameId];
}

export interface TimerAdjustOptions {
  deltaSec?: number;
  makeManual?: boolean;
}

export function computeEndsAt(now: number, durationSec: number): number | null {
  return durationSec > 0 ? now + durationSec * 1000 : null;
}

export function adjustSimplePhaseTimers(
  state: { startedAt: number; endsAt: number | null },
  pausedDurationMs: number
): void {
  state.startedAt += pausedDurationMs;
  if (state.endsAt !== null) {
    state.endsAt += pausedDurationMs;
  }
}

export function applyTimerAdjustment(
  currentEndsAt: number | null,
  now: number,
  opts: TimerAdjustOptions
): { changed: boolean; nextEndsAt: number | null } {
  if (opts.makeManual) {
    return {
      changed: currentEndsAt !== null,
      nextEndsAt: null,
    };
  }
  if (typeof opts.deltaSec === 'number' && opts.deltaSec !== 0) {
    const deltaMs = opts.deltaSec * 1000;
    if (currentEndsAt === null) {
      if (deltaMs <= 0) {
        return { changed: false, nextEndsAt: null };
      }
      return { changed: true, nextEndsAt: now + deltaMs };
    }
    const minTarget = deltaMs > 0 ? now + 2000 : now;
    const nextEndsAt = Math.max(minTarget, currentEndsAt + deltaMs);
    return { changed: nextEndsAt !== currentEndsAt, nextEndsAt };
  }
  return { changed: false, nextEndsAt: currentEndsAt };
}

export interface GameModule<TState extends { gameId: GameId }> {
  readonly id: GameId;
  readonly meta: GameModuleMeta;
  createInitialState(ctx: GameRuntimeContext, options?: GameInitOptions): TState;
  handlePlayerAction(
    ctx: GameRuntimeContext,
    state: TState,
    playerId: string,
    action: GameActionInput
  ): GameActionResult;
  handleModAction(
    ctx: GameRuntimeContext,
    state: TState,
    action: ModActionInput
  ): GameActionResult;
  onModerateItem?(
    ctx: GameRuntimeContext,
    state: TState,
    item: PendingModerationItem,
    decision: 'approve' | 'reject'
  ): void;
  onTick(ctx: GameRuntimeContext, state: TState): boolean;
  advanceNextStep(ctx: GameRuntimeContext, state: TState): boolean;
  adjustTimersForPause?(state: TState, pausedDurationMs: number): void;
  adjustActiveTimer?(state: TState, now: number, opts: TimerAdjustOptions): boolean;
  updateSettings?(state: TState, settings: AllGameSettings[GameId]): void;
  wipeUserTexts(state: TState): void;
  getPublicState(state: TState, viewerPlayerId: string | null, isMod: boolean): GamePublicState;
}
