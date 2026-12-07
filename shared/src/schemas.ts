import { z } from 'zod';

export const GAME_IDS = [
  'manifest-arena',
  'manifest-quiz',
  'who-manifested',
  'common-mind',
  'emoji-cipher',
  'who-among-us',
  'midnight-panic',
  'silent-agent',
  'bluff-master',
  'chaos-duel',
  'share-or-steal',
  'cursed-gifts',
  'blind-ranking',
  'closest-shot',
  'wavelength',
  'catch-lyrics',
  'pixel-draw',
] as const;

export const MANIFEST_ARENA_CATEGORIES = ['music-pop', 'gundem-2026', 'mixed'] as const;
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
    kind: z.literal('manifest-arena:answer'),
    roundId: z.string().min(1).max(80),
    optionIndex: z.number().int().min(0).max(3),
  }),
  z.strictObject({
    kind: z.literal('manifest-quiz:answer'),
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
  z.strictObject({
    kind: z.literal('silent-agent:clue'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(1).max(20),
  }),
  z.strictObject({
    kind: z.literal('silent-agent:tag'),
    roundId: z.string().min(1).max(80),
    targetPlayerId: z.string().min(1).max(80),
    tag: z.enum(['too-general', 'super-suspicious', 'definitely-innocent']),
  }),
  z.strictObject({
    kind: z.literal('silent-agent:vote'),
    roundId: z.string().min(1).max(80),
    targetId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('bluff-master:lie'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(1).max(50),
  }),
  z.strictObject({
    kind: z.literal('bluff-master:vote'),
    roundId: z.string().min(1).max(80),
    choiceId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('chaos-duel:submit'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(1).max(90),
  }),
  z.strictObject({
    kind: z.literal('chaos-duel:vote'),
    roundId: z.string().min(1).max(80),
    matchupId: z.string().min(1).max(80),
    submissionId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('share-or-steal:bluff'),
    roundId: z.string().min(1).max(80),
    cardIndex: z.number().int().min(0).max(3),
  }),
  z.strictObject({
    kind: z.literal('share-or-steal:decide'),
    roundId: z.string().min(1).max(80),
    choice: z.enum(['share', 'steal']),
  }),
  z.strictObject({
    kind: z.literal('share-or-steal:vip-predict'),
    roundId: z.string().min(1).max(80),
    prediction: z.enum(['both-share', 'one-steals', 'both-steal']),
  }),
  z.strictObject({
    kind: z.literal('cursed-gifts:decide'),
    roundId: z.string().min(1).max(80),
    stepNumber: z.number().int().min(0).max(12),
    decision: z.enum(['continue', 'cash-out']),
  }),
  z.strictObject({
    kind: z.literal('cursed-gifts:react'),
    roundId: z.string().min(1).max(80),
    emoji: z.enum(['😂', '😱', '🔥', '💸']),
  }),
  z.strictObject({
    kind: z.literal('blind-ranking:place'),
    roundId: z.string().min(1).max(80),
    itemIndex: z.number().int().min(0).max(4),
    slot: z.number().int().min(1).max(5),
  }),
  z.strictObject({
    kind: z.literal('closest-shot:submit'),
    roundId: z.string().min(1).max(80),
    value: z.number().finite().min(-1_000_000_000).max(1_000_000_000),
  }),
  z.strictObject({
    kind: z.literal('wavelength:clue'),
    roundId: z.string().min(1).max(80),
    clue: z.string().min(1).max(60),
  }),
  z.strictObject({
    kind: z.literal('wavelength:guess'),
    roundId: z.string().min(1).max(80),
    value: z.number().int().min(0).max(100),
  }),
  z.strictObject({
    kind: z.literal('catch-lyrics:submit'),
    roundId: z.string().min(1).max(80),
    indices: z.array(z.number().int().min(0).max(10)).min(1).max(10),
  }),
  z.strictObject({
    kind: z.literal('pixel-draw:stroke'),
    roundId: z.string().min(1).max(80),
    deltas: z
      .array(
        z.strictObject({
          index: z.number().int().min(0).max(99),
          color: z.number().int().min(0).max(8),
        })
      )
      .min(1)
      .max(100),
  }),
  z.strictObject({
    kind: z.literal('pixel-draw:undo'),
    roundId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('pixel-draw:clear'),
    roundId: z.string().min(1).max(80),
  }),
  z.strictObject({
    kind: z.literal('pixel-draw:guess'),
    roundId: z.string().min(1).max(80),
    text: z.string().min(1).max(60),
  }),
]);

const OptionalDurationSec = z.union([z.literal(0), z.number().int().min(5).max(300)]);
const ActiveDurationSec = z.union([z.literal(0), z.number().int().min(10).max(300)]);
const RevealDurationSec = z.union([z.literal(0), z.number().int().min(5).max(180)]);

export const ManifestArenaSettingsSchema = z.strictObject({
  category: z.enum(MANIFEST_ARENA_CATEGORIES),
  rounds: z.number().int().min(1).max(15),
  questionDurationSec: OptionalDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const ManifestQuizSettingsSchema = z.strictObject({
  questionCount: z.union([z.literal(10), z.literal(15), z.literal(25)]),
  orderMode: z.enum(MANIFEST_QUIZ_ORDER_MODES),
  questionDurationSec: OptionalDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const WhoManifestedSettingsSchema = z.strictObject({
  collectDurationSec: ActiveDurationSec,
  guessDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const CommonMindSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(12),
  answeringDurationSec: ActiveDurationSec,
  reviewDurationSec: OptionalDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const EmojiCipherSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(12),
  pickEmojisDurationSec: ActiveDurationSec,
  guessDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const WhoAmongUsSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(15),
  votingDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const MidnightPanicSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(10),
  initialTurnSec: z.number().int().min(5).max(60),
  minTurnSec: z.number().int().min(3).max(30),
  stepDecreaseMs: z.number().int().min(0).max(5000),
  roundOverDurationSec: RevealDurationSec,
});

export const SilentAgentSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(10),
  secretMode: z.boolean(),
  clueDurationSec: ActiveDurationSec,
  voteDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const BluffMasterSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(10),
  writingDurationSec: ActiveDurationSec,
  votingDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const ChaosDuelSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(8),
  writingDurationSec: ActiveDurationSec,
  votingDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

const FastPhaseDurationSec = z.union([z.literal(0), z.number().int().min(4).max(120)]);

export const ShareOrStealSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(8),
  bluffDurationSec: FastPhaseDurationSec,
  decisionDurationSec: FastPhaseDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const CursedGiftsSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(8),
  decisionDurationSec: FastPhaseDurationSec,
  roundOverDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const BlindRankingSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(8),
  itemDurationSec: FastPhaseDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const ClosestShotSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(15),
  answeringDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const WavelengthSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(10),
  clueDurationSec: ActiveDurationSec,
  guessDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const CatchLyricsSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(15),
  roundDurationSec: OptionalDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const PixelDrawSettingsSchema = z.strictObject({
  rounds: z.number().int().min(1).max(10),
  drawDurationSec: ActiveDurationSec,
  revealDurationSec: RevealDurationSec,
  autoAdvanceOnAllDone: z.boolean(),
});

export const GameSettingsUpdatePayloadSchema = z.discriminatedUnion('gameId', [
  z.strictObject({
    gameId: z.literal('manifest-arena'),
    settings: ManifestArenaSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('manifest-quiz'),
    settings: ManifestQuizSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('who-manifested'),
    settings: WhoManifestedSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('common-mind'),
    settings: CommonMindSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('emoji-cipher'),
    settings: EmojiCipherSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('who-among-us'),
    settings: WhoAmongUsSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('midnight-panic'),
    settings: MidnightPanicSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('silent-agent'),
    settings: SilentAgentSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('bluff-master'),
    settings: BluffMasterSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('chaos-duel'),
    settings: ChaosDuelSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('share-or-steal'),
    settings: ShareOrStealSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('cursed-gifts'),
    settings: CursedGiftsSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('blind-ranking'),
    settings: BlindRankingSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('closest-shot'),
    settings: ClosestShotSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('wavelength'),
    settings: WavelengthSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('catch-lyrics'),
    settings: CatchLyricsSettingsSchema.partial(),
  }),
  z.strictObject({
    gameId: z.literal('pixel-draw'),
    settings: PixelDrawSettingsSchema.partial(),
  }),
]);

export const ModStartGameSchema = z.strictObject({
  gameId: z.enum(GAME_IDS),
  category: z.enum(MANIFEST_ARENA_CATEGORIES).optional(),
  settings: z
    .union([
      ManifestArenaSettingsSchema.partial(),
      ManifestQuizSettingsSchema.partial(),
      WhoManifestedSettingsSchema.partial(),
      CommonMindSettingsSchema.partial(),
      EmojiCipherSettingsSchema.partial(),
      WhoAmongUsSettingsSchema.partial(),
      MidnightPanicSettingsSchema.partial(),
      SilentAgentSettingsSchema.partial(),
      BluffMasterSettingsSchema.partial(),
      ChaosDuelSettingsSchema.partial(),
      ShareOrStealSettingsSchema.partial(),
      CursedGiftsSettingsSchema.partial(),
      BlindRankingSettingsSchema.partial(),
      ClosestShotSettingsSchema.partial(),
      WavelengthSettingsSchema.partial(),
      CatchLyricsSettingsSchema.partial(),
      PixelDrawSettingsSchema.partial(),
    ])
    .optional(),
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
