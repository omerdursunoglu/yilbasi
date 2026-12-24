import { z } from 'zod';

import { ARCADE_IDS } from './types.js';
export const GAME_IDS = ['manifest-quiz', ...ARCADE_IDS] as const;
export const MANIFEST_QUIZ_ORDER_MODES = ['progressive', 'shuffled'] as const;

export const BEST_N_VALUES = [3, 4, 5, 'all'] as const;

export const ModLoginHttpSchema = z.strictObject({
  pin: z.string().min(4).max(128),
});

export const AvatarIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{8,40}$/);

export const PlayerJoinSchema = z.strictObject({
  nickname: z.string().min(2).max(24),
  entryPin: z.string().max(64).optional().default(''),
  deviceId: z.string().min(8).max(80),
  avatarId: AvatarIdSchema.optional(),
  honeypot: z.string().max(128).optional().default(''),
  formOpenedAt: z.number().int().nonnegative().optional(),
  reconnectToken: z.string().max(512).optional(),
});

export const PlayerUpdateAvatarSchema = z.strictObject({
  avatarId: AvatarIdSchema.nullable(),
});

export const PlayerReconnectSchema = z.strictObject({
  reconnectToken: z.string().min(16).max(512),
  deviceId: z.string().min(8).max(80),
});

export const PlayerReturnFromAfkSchema = z.strictObject({
  confirm: z.literal(true),
});

export const GameActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('manifest-quiz:answer'),
    roundId: z.string().min(1).max(80),
    optionIndex: z.number().int().min(0).max(3),
  }),
  z.strictObject({
    kind: z.literal('party:play'),
    roundId: z.string().min(1).max(80),
    move: z.enum(['write', 'challenge', 'vote', 'target', 'play', 'draw']),
    words: z.array(z.string().max(36)).length(5).optional(),
    target: z.string().max(100).optional(),
    vote: z.enum(['yes', 'no']).optional(),
    card: z.number().int().min(0).max(39).optional(),
    pile: z.number().int().min(0).max(1).optional(),
  }),
]);

const OptionalDurationSec = z.union([z.literal(0), z.number().int().min(5).max(300)]);
const RevealDurationSec = z.union([z.literal(0), z.number().int().min(5).max(180)]);

export const ManifestQuizSettingsSchema = z.strictObject({
  questionCount: z.union([z.literal(10), z.literal(15), z.literal(25)]),
  orderMode: z.enum(MANIFEST_QUIZ_ORDER_MODES),
  questionDurationSec: OptionalDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

const arcadeSettings = z
  .strictObject({
    rounds: z.number().int().min(1).max(10),
    questionDurationSec: OptionalDurationSec,
    revealDurationSec: RevealDurationSec,
    autoAdvanceOnAllDone: z.boolean(),
  })
  .partial();
export const GameSettingsUpdatePayloadSchema = z.discriminatedUnion('gameId', [
  z.strictObject({
    gameId: z.literal('manifest-quiz'),
    settings: ManifestQuizSettingsSchema.partial(),
  }),
  z.strictObject({ gameId: z.enum(ARCADE_IDS), settings: arcadeSettings }),
]);
export const ModStartGameSchema = z.strictObject({
  practiceBots: z.number().int().min(1).max(12).optional(),
  gameId: z.enum(GAME_IDS),
  settings: z.union([arcadeSettings, ManifestQuizSettingsSchema.partial()]).optional(),
});
export const ModActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('create-room'),
    entryPin: z.string().trim().min(2).max(32).optional(),
  }),
  z.strictObject({
    kind: z.literal('close-room'),
  }),
  z.strictObject({
    kind: z.literal('toggle-safe-mode'),
    enabled: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('toggle-room-lock'),
    locked: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('toggle-waiting-room'),
    enabled: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('set-best-n'),
    bestN: z.union([z.literal(3), z.literal(4), z.literal(5), z.literal('all')]),
  }),
  z.strictObject({
    kind: z.literal('toggle-pause'),
    paused: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('next-step'),
  }),
  z.strictObject({
    kind: z.literal('end-game'),
  }),
  z.strictObject({
    kind: z.literal('back-to-lobby'),
  }),
  z.strictObject({
    kind: z.literal('show-final-podium'),
  }),
  z.strictObject({
    kind: z.literal('set-podium-view'),
    view: z.enum(['game', 'overall']),
  }),
  z.strictObject({
    kind: z.literal('panic-clear'),
  }),
  z.strictObject({
    kind: z.literal('test-celebration'),
  }),
  z.strictObject({
    kind: z.literal('clear-celebration'),
  }),
  z.strictObject({
    kind: z.literal('moderate-item'),
    itemId: z.string().min(1).max(80),
    decision: z.enum(['approve', 'reject']),
  }),
  z.strictObject({
    kind: z.literal('waiting-decision'),
    waitingId: z.string().min(1).max(80),
    decision: z.enum(['accept', 'reject']),
  }),
  z.strictObject({
    kind: z.literal('remove-player'),
    playerId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('kick-ban-player'),
    playerId: z.string().min(1).max(80),
    reason: z.string().max(120).optional(),
    scope: z.enum(['device', 'ip-and-device']).optional(),
    durationMinutes: z.number().int().min(1).max(1440).nullable().optional(),
  }),
  z.strictObject({
    kind: z.literal('unban-record'),
    banId: z.number().int().positive(),
  }),
  z.strictObject({
    kind: z.literal('clear-all-bans'),
  }),
  z.strictObject({
    kind: z.literal('clear-brute-force-locks'),
  }),
  z.strictObject({
    kind: z.literal('update-security-settings'),
    settings: z.strictObject({
      profanityFilterEnabled: z.boolean().optional(),
      spamLinkFilterEnabled: z.boolean().optional(),
      rejectHtmlMarkup: z.boolean().optional(),
      customBlockedWords: z.array(z.string().min(1).max(40)).max(100).optional(),

      rateLimitEnabled: z.boolean().optional(),
      rateLimitMaxPerSec: z.number().int().min(3).max(60).optional(),
      rateLimitWarnings: z.number().int().min(1).max(10).optional(),
      rateLimitAction: z.enum(['warn-only', 'temp-ban']).optional(),
      rateLimitBanMinutes: z.number().int().min(1).max(120).optional(),
      rateLimitExemptMods: z.boolean().optional(),

      maxConnectionsPerIp: z.number().int().min(1).max(100).optional(),
      botGuardEnabled: z.boolean().optional(),
      minFormFillMs: z.number().int().min(0).max(5000).optional(),
      bruteForceEnabled: z.boolean().optional(),
      bruteForceMaxAttempts: z.number().int().min(2).max(20).optional(),
      bruteForceLockMinutes: z.number().int().min(1).max(120).optional(),

      defaultBanScope: z.enum(['device', 'ip-and-device']).optional(),
    }),
  }),
  z.strictObject({
    kind: z.literal('reset-security-settings'),
  }),
  z.strictObject({
    kind: z.literal('change-moderator-pin'),
    newPin: z.string().min(4).max(128),
  }),
  z.strictObject({
    kind: z.literal('set-entry-pin'),
    entryPin: z.string().max(64).optional(),
    enabled: z.boolean().optional(),
  }),
  z.strictObject({
    kind: z.literal('update-game-settings'),
    payload: GameSettingsUpdatePayloadSchema,
  }),
  z.strictObject({
    kind: z.literal('reset-game-settings'),
    gameId: z.enum(GAME_IDS),
  }),
  z.strictObject({
    kind: z.literal('adjust-timer'),
    deltaSec: z.number().int().min(-60).max(300).optional(),
    makeManual: z.boolean().optional(),
  }),
  z.strictObject({
    kind: z.literal('clear-chat'),
  }),
  z.strictObject({
    kind: z.literal('delete-chat-message'),
    messageId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('set-tiktok-live-url'),
    url: z.string().max(300),
  }),
  z.strictObject({
    kind: z.literal('add-bots'),
    count: z.number().int().min(1).max(12),
  }),
  z.strictObject({
    kind: z.literal('clear-bots'),
  }),
  z.strictObject({
    kind: z.literal('toggle-bot-auto-answer'),
    enabled: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal('add-test-seats'),
    count: z.number().int().min(1).max(12),
  }),
  z.strictObject({
    kind: z.literal('clear-test-seats'),
  }),
  z.strictObject({
    kind: z.literal('switch-test-seat'),
    playerId: z.string().min(1).max(80),
  }),
]);

export const ChatSendSchema = z.strictObject({
  text: z.string().min(1).max(240),
});

export const VoiceJoinSchema = z.strictObject({
  listenOnly: z.boolean().optional().default(false),
  muted: z.boolean().optional().default(false),
});

export const VoiceMuteSchema = z.strictObject({
  muted: z.boolean(),
});

export const VoiceModeSchema = z.strictObject({
  isListenOnly: z.boolean(),
  isMuted: z.boolean(),
});

export const VoiceRelayTargetsSchema = z.strictObject({
  peerIds: z.array(z.string().min(1).max(100)).max(24),
});

export const VoiceSignalSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('offer'),
    to: z.string().min(1).max(100),
    sdp: z.object({
      type: z.literal('offer'),
      sdp: z.string().min(1).max(12000),
    }),
  }),
  z.strictObject({
    kind: z.literal('answer'),
    to: z.string().min(1).max(100),
    sdp: z.object({
      type: z.literal('answer'),
      sdp: z.string().min(1).max(12000),
    }),
  }),
  z.strictObject({
    kind: z.literal('ice'),
    to: z.string().min(1).max(100),
    candidate: z.object({
      candidate: z.string().max(2048),
      sdpMid: z.string().max(128).nullable().optional(),
      sdpMLineIndex: z.number().int().min(0).max(32).nullable().optional(),
      usernameFragment: z.string().max(256).nullable().optional(),
    }),
  }),
]);

export const VoiceModKickSchema = z.strictObject({
  peerId: z.string().min(1).max(100),
});

export type ChatSendInput = z.infer<typeof ChatSendSchema>;
export type VoiceJoinInput = z.infer<typeof VoiceJoinSchema>;
export type VoiceMuteInput = z.infer<typeof VoiceMuteSchema>;
export type VoiceSignalInput = z.infer<typeof VoiceSignalSchema>;
export type GameSettingsUpdatePayload = z.infer<typeof GameSettingsUpdatePayloadSchema>;

export type GameActionInput = z.infer<typeof GameActionSchema>;
export type ModActionInput = z.infer<typeof ModActionSchema>;
export type ModStartGameInput = z.infer<typeof ModStartGameSchema>;
export type PlayerJoinInput = z.infer<typeof PlayerJoinSchema>;
