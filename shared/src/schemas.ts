import { z } from 'zod';

export const GAME_IDS = [
  'manifest-arena',
  'who-manifested',
  'common-mind',
  'emoji-cipher',
  'who-among-us',
  'midnight-panic',
] as const;

export const MANIFEST_ARENA_CATEGORIES = ['music-pop', 'gundem-2026', 'mixed'] as const;

export const BEST_N_VALUES = [3, 4, 5, 'all'] as const;

export const ModLoginHttpSchema = z.strictObject({
  pin: z.string().min(4).max(128),
});

export const PlayerJoinSchema = z.strictObject({
  nickname: z.string().min(2).max(24),
  deviceId: z.string().min(8).max(80),
  honeypot: z.string().max(128).optional().default(''),
  formOpenedAt: z.number().int().nonnegative().optional(),
  reconnectToken: z.string().max(512).optional(),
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
    kind: z.literal('manifest-arena:answer'),
    roundId: z.string().min(1).max(80),
    optionIndex: z.number().int().min(0).max(3),
  }),
  z.strictObject({
    kind: z.literal('who-manifested:submit'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(2).max(160),
  }),
  z.strictObject({
    kind: z.literal('who-manifested:vote'),
    roundId: z.string().min(1).max(80),
    manifestId: z.string().min(1).max(80),
    authorId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('common-mind:submit'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(1).max(60),
  }),
  z.strictObject({
    kind: z.literal('emoji-cipher:set-emojis'),
    roundId: z.string().min(1).max(80),
    emojis: z.array(z.string().min(1).max(16)).min(1).max(5),
  }),
  z.strictObject({
    kind: z.literal('emoji-cipher:guess'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('who-among-us:vote'),
    roundId: z.string().min(1).max(80),
    candidateId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('midnight-panic:word'),
    roundId: z.string().min(1).max(80),
    word: z.string().min(2).max(40),
  }),
]);

export const ModStartGameSchema = z.strictObject({
  gameId: z.enum(GAME_IDS),
  category: z.enum(MANIFEST_ARENA_CATEGORIES).optional(),
});

export const ModActionSchema = z.discriminatedUnion('kind', [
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
    kind: z.literal('kick-ban-player'),
    playerId: z.string().min(1).max(80),
    reason: z.string().max(120).optional(),
  }),
  z.strictObject({
    kind: z.literal('common-mind:merge-groups'),
    roundId: z.string().min(1).max(80),
    sourceGroupId: z.string().min(1).max(80),
    targetGroupId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('common-mind:finalize'),
    roundId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('midnight-panic:reject-word'),
    roundId: z.string().min(1).max(80),
    wordId: z.string().min(1).max(80),
  }),
]);

export type GameActionInput = z.infer<typeof GameActionSchema>;
export type ModActionInput = z.infer<typeof ModActionSchema>;
export type ModStartGameInput = z.infer<typeof ModStartGameSchema>;
export type PlayerJoinInput = z.infer<typeof PlayerJoinSchema>;
