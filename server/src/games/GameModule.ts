import type {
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
  wipeUserTexts(state: TState): void;
  getPublicState(state: TState, viewerPlayerId: string | null, isMod: boolean): GamePublicState;
}
