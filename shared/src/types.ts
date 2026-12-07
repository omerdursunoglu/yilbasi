export type GameId =
  | 'manifest-arena'
  | 'manifest-quiz'
  | 'who-manifested'
  | 'common-mind'
  | 'emoji-cipher'
  | 'who-among-us'
  | 'midnight-panic';

export type ManifestArenaCategory = 'music-pop' | 'gundem-2026' | 'mixed';
export type ManifestQuizDifficulty = 'easy' | 'medium' | 'hard';
export type ManifestQuizOrderMode = 'progressive' | 'shuffled';
export type ManifestQuizQuestionCount = 10 | 15 | 25;

export type BestNSetting = 3 | 4 | 5 | 'all';

export type RoomPhase = 'lobby' | 'safe-waiting' | 'in-game' | 'podium';

export interface GameModuleMeta {
  id: GameId;
  title: string;
  subtitle: string;
  description: string;
  minPlayers: number;
  badge: string;
  accentHex: string;
}

export const GAME_CATALOG: Record<GameId, GameModuleMeta> = {
  'manifest-arena': {
    id: 'manifest-arena',
    title: 'Bilgi Arenası',
    subtitle: 'Hızlı Bilgi & Pop Kültür',
    description: '4 şıklı hızlı turlar. Doğru bilen + hızlı olan ekstra puan kapar!',
    minPlayers: 1,
    badge: 'Bilgi',
    accentHex: '#FF2E93',
  },
  'manifest-quiz': {
    id: 'manifest-quiz',
    title: 'Manifest Quiz',
    subtitle: 'Gerçek Manifam Testi • 2026 Güncel',
    description: '25 Güncel Soru • 2026 — Kolaydan zora 4 şıklı hız ve Manifam serisi (combo) bilgi yarışması!',
    minPlayers: 1,
    badge: '25 Güncel Soru • 2026',
    accentHex: '#C5DF3A',
  },
  'who-manifested': {
    id: 'who-manifested',
    title: 'Bu Dilek Kimin?',
    subtitle: 'Anonim Yeni Yıl Tahmini',
    description: 'Herkes 2027 dileğini yazar; sonra kimin yazdığını tahmin ederiz. Yakalanmayan gizem bonusu alır!',
    minPlayers: 2,
    badge: 'Sosyal',
    accentHex: '#FFD166',
  },
  'common-mind': {
    id: 'common-mind',
    title: 'Ortak Zihin',
    subtitle: 'Çoğunluğa Uy',
    description: 'En popüler cevabı tahmin et! Aynı şeyi yazan çoğunluk puanları toplar.',
    minPlayers: 2,
    badge: 'Trend',
    accentHex: '#9D4EDD',
  },
  'emoji-cipher': {
    id: 'emoji-cipher',
    title: 'Emoji Şifresi',
    subtitle: 'En Fazla 5 Emojiyle Anlat',
    description: 'Anlatıcı şarkı, film veya 2026 olayını emojilerle anlatır; ilk bilen en yüksek puanı alır!',
    minPlayers: 2,
    badge: 'Tahmin',
    accentHex: '#06D6A0',
  },
  'who-among-us': {
    id: 'who-among-us',
    title: 'Bizden Kim?',
    subtitle: 'Canlı Grup Oylaması',
    description: 'Yılbaşı senaryosu kime uyuyor? Çoğunluğun seçtiği ismi yakala, puanları topla!',
    minPlayers: 2,
    badge: 'Oylama',
    accentHex: '#FF70A6',
  },
  'midnight-panic': {
    id: 'midnight-panic',
    title: 'Gece Yarısı Paniği',
    subtitle: 'Sıcak Patates Refleks',
    description: 'Kategori + harf gelir, süre azalır! Geçerli kelime yazıp bombayı devret, son 3e kal!',
    minPlayers: 2,
    badge: 'Refleks',
    accentHex: '#FF4D6D',
  },
};

export interface ManifestArenaSettings {
  category: ManifestArenaCategory;
  rounds: number;
  /** 0 = Moderatör geçene kadar süresiz */
  questionDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface ManifestQuizSettings {
  questionCount: ManifestQuizQuestionCount;
  orderMode: ManifestQuizOrderMode;
  /** 0 = Moderatör geçene kadar süresiz */
  questionDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface WhoManifestedSettings {
  /** 0 = Moderatör geçene kadar süresiz */
  collectDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz */
  guessDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface CommonMindSettings {
  rounds: number;
  /** 0 = Moderatör geçene kadar süresiz */
  answeringDurationSec: number;
  /** 0 = Moderatör sonuçları açana kadar süresiz */
  reviewDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface EmojiCipherSettings {
  rounds: number;
  /** 0 = Moderatör geçene kadar süresiz */
  pickEmojisDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz */
  guessDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface WhoAmongUsSettings {
  rounds: number;
  /** 0 = Moderatör geçene kadar süresiz */
  votingDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface MidnightPanicSettings {
  rounds: number;
  initialTurnSec: number;
  minTurnSec: number;
  stepDecreaseMs: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  roundOverDurationSec: number;
}

export interface AllGameSettings {
  'manifest-arena': ManifestArenaSettings;
  'manifest-quiz': ManifestQuizSettings;
  'who-manifested': WhoManifestedSettings;
  'common-mind': CommonMindSettings;
  'emoji-cipher': EmojiCipherSettings;
  'who-among-us': WhoAmongUsSettings;
  'midnight-panic': MidnightPanicSettings;
}

export const DEFAULT_GAME_SETTINGS: AllGameSettings = {
  'manifest-arena': {
    category: 'mixed',
    rounds: 5,
    questionDurationSec: 25,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'manifest-quiz': {
    questionCount: 15,
    orderMode: 'progressive',
    questionDurationSec: 15,
    revealDurationSec: 6,
    autoAdvanceOnAllDone: true,
  },
  'who-manifested': {
    collectDurationSec: 60,
    guessDurationSec: 30,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'common-mind': {
    rounds: 4,
    answeringDurationSec: 45,
    reviewDurationSec: 0,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'emoji-cipher': {
    rounds: 4,
    pickEmojisDurationSec: 45,
    guessDurationSec: 45,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'who-among-us': {
    rounds: 5,
    votingDurationSec: 30,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'midnight-panic': {
    rounds: 3,
    initialTurnSec: 10,
    minTurnSec: 5,
    stepDecreaseMs: 500,
    roundOverDurationSec: 0,
  },
};

export function cloneDefaultGameSettings(): AllGameSettings {
  return {
    'manifest-arena': { ...DEFAULT_GAME_SETTINGS['manifest-arena'] },
    'manifest-quiz': { ...DEFAULT_GAME_SETTINGS['manifest-quiz'] },
    'who-manifested': { ...DEFAULT_GAME_SETTINGS['who-manifested'] },
    'common-mind': { ...DEFAULT_GAME_SETTINGS['common-mind'] },
    'emoji-cipher': { ...DEFAULT_GAME_SETTINGS['emoji-cipher'] },
    'who-among-us': { ...DEFAULT_GAME_SETTINGS['who-among-us'] },
    'midnight-panic': { ...DEFAULT_GAME_SETTINGS['midnight-panic'] },
  };
}

export function mergeWithDefaultGameSettings(
  raw?: Partial<AllGameSettings> | null
): AllGameSettings {
  const base = cloneDefaultGameSettings();
  if (!raw) return base;
  return {
    'manifest-arena': { ...base['manifest-arena'], ...(raw['manifest-arena'] ?? {}) },
    'manifest-quiz': { ...base['manifest-quiz'], ...(raw['manifest-quiz'] ?? {}) },
    'who-manifested': { ...base['who-manifested'], ...(raw['who-manifested'] ?? {}) },
    'common-mind': { ...base['common-mind'], ...(raw['common-mind'] ?? {}) },
    'emoji-cipher': { ...base['emoji-cipher'], ...(raw['emoji-cipher'] ?? {}) },
    'who-among-us': { ...base['who-among-us'], ...(raw['who-among-us'] ?? {}) },
    'midnight-panic': { ...base['midnight-panic'], ...(raw['midnight-panic'] ?? {}) },
  };
}

export interface PlayerPublic {
  id: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  isConnected: boolean;
  isAfk: boolean;
  isModeratorPlayer: boolean;
  currentGameScore: number;
  overallPoints: number;
  gamesPlayedCount: number;
  bestGamePoints: number[];
  joinedAt: number;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  score: number;
  isConnected: boolean;
  isAfk: boolean;
  isModeratorPlayer: boolean;
  gamesPlayedCount?: number;
  bestGamePoints?: number[];
}

export interface PodiumSummary {
  mode?: 'game' | 'final';
  canToggleGameView?: boolean;
  gameId: GameId | 'overall';
  gameTitle: string;
  finishedAt: number;
  top3: LeaderboardEntry[];
  rankings?: LeaderboardEntry[];
  f1PointsAwarded: Array<{
    playerId: string;
    nickname: string;
    rank: number;
    f1Points: number;
  }>;
}

export interface PendingModerationItem {
  id: string;
  playerId: string;
  nickname: string;
  gameId: GameId;
  roundId: string;
  kind: 'manifest' | 'common-mind-answer' | 'emoji-guess' | 'panic-word';
  text: string;
  createdAt: number;
}

export interface WaitingRoomEntry {
  id: string;
  nickname: string;
  requestedAt: number;
}

export interface ManifestArenaPublicState {
  gameId: 'manifest-arena';
  phase: 'question' | 'reveal' | 'finished';
  category: ManifestArenaCategory;
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  question: {
    id: string;
    prompt: string;
    options: string[];
    categoryLabel: string;
  };
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  mySubmission: {
    optionIndex: number;
    pointsAwarded?: number;
    isCorrect?: boolean;
  } | null;
  reveal?: {
    correctIndex: number;
    explanation: string;
    optionCounts: number[];
    roundWinners: Array<{ playerId: string; nickname: string; points: number }>;
  };
}

export interface WhoManifestedPublicState {
  gameId: 'who-manifested';
  phase: 'collecting' | 'guessing' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  prompt: string;
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  pendingModerationCount: number;
  myManifestStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  myManifestText: string | null;
  currentManifest: {
    manifestId: string;
    text: string;
    index: number;
    total: number;
    candidates: Array<{ id: string; nickname: string }>;
  } | null;
  votedPlayerIds: string[];
  myVoteAuthorId: string | null;
  reveal?: {
    manifestId: string;
    text: string;
    authorId: string;
    authorNickname: string;
    correctGuesserIds: string[];
    mysteryBonusAwarded: boolean;
    voteBreakdown: Array<{
      candidateId: string;
      candidateNickname: string;
      count: number;
    }>;
  };
}

export interface CommonMindGroupPublic {
  groupId: string;
  displayText: string;
  count: number;
  playerNicknames: string[];
  pointsEach: number;
  isWinningGroup: boolean;
}

export interface CommonMindPublicState {
  gameId: 'common-mind';
  phase: 'answering' | 'review' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  prompt: string;
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  pendingModerationCount: number;
  myAnswerStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  myAnswerText: string | null;
  groups: CommonMindGroupPublic[];
}

export interface EmojiCipherPublicState {
  gameId: 'emoji-cipher';
  phase: 'narrator-picking' | 'guessing' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  narratorId: string;
  narratorNickname: string;
  categoryLabel: string;
  emojis: string[];
  startedAt: number;
  endsAt: number | null;
  secretTargetForNarrator: {
    title: string;
    hint: string;
  } | null;
  solvedPlayerIds: string[];
  mySolved: boolean;
  recentGuesses: Array<{
    id: string;
    nickname: string;
    text: string;
    isCorrect: boolean;
  }>;
  reveal?: {
    title: string;
    categoryLabel: string;
    solvedBy: Array<{ playerId: string; nickname: string; points: number }>;
    narratorPoints: number;
  };
}

export interface WhoAmongUsPublicState {
  gameId: 'who-among-us';
  phase: 'voting' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  prompt: string;
  candidates: Array<{ id: string; nickname: string }>;
  startedAt: number;
  endsAt: number | null;
  votedPlayerIds: string[];
  myVoteTargetId: string | null;
  reveal?: {
    winningCandidateIds: string[];
    tally: Array<{
      candidateId: string;
      nickname: string;
      votes: number;
      percentage: number;
    }>;
    winners: Array<{ playerId: string; nickname: string; points: number }>;
  };
}

export interface MidnightPanicPublicState {
  gameId: 'midnight-panic';
  phase: 'playing' | 'round-over' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  category: string;
  letter: string;
  currentHolderId: string | null;
  currentHolderNickname: string | null;
  turnStartedAt: number;
  turnEndsAt: number;
  turnDurationMs: number;
  roundOverEndsAt: number | null;
  alivePlayerIds: string[];
  eliminatedPlayerIds: string[];
  usedWords: Array<{
    id: string;
    word: string;
    playerId: string;
    nickname: string;
    approved: boolean;
  }>;
  lastEvent: {
    type: 'passed' | 'exploded' | 'rejected';
    playerId: string;
    nickname: string;
    word?: string;
    message: string;
    at: number;
  } | null;
  survivorWinners?: Array<{ playerId: string; nickname: string; points: number }>;
}

export interface ManifestQuizPublicState {
  gameId: 'manifest-quiz';
  phase: 'question' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  question: {
    id: string;
    difficulty: ManifestQuizDifficulty;
    category: string;
    question: string;
    options: string[];
  };
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  myStreak: number;
  hotStreaks: Array<{ playerId: string; nickname: string; streak: number }>;
  mySubmission: {
    optionIndex: number;
    pointsAwarded?: number;
    basePoints?: number;
    speedBonus?: number;
    multiplier?: number;
    isCorrect?: boolean;
  } | null;
  reveal?: {
    correctIndex: number;
    funFact: string;
    optionCounts: number[];
    totalAnswers: number;
    roundWinners: Array<{
      playerId: string;
      nickname: string;
      points: number;
      streak: number;
      multiplier: number;
    }>;
  };
}

export type GamePublicState =
  | ManifestArenaPublicState
  | ManifestQuizPublicState
  | WhoManifestedPublicState
  | CommonMindPublicState
  | EmojiCipherPublicState
  | WhoAmongUsPublicState
  | MidnightPanicPublicState;

export type BanScope = 'device' | 'ip' | 'ip-and-device';

export type RateLimitAction = 'warn-only' | 'temp-ban';

export type DefaultBanScope = 'device' | 'ip-and-device';

export interface SecuritySettings {
  // İçerik & Spam Koruması
  profanityFilterEnabled: boolean;
  spamLinkFilterEnabled: boolean;
  rejectHtmlMarkup: boolean;
  customBlockedWords: string[];

  // Flood & Hız Limiti
  rateLimitEnabled: boolean;
  rateLimitMaxPerSec: number;
  rateLimitWarnings: number;
  rateLimitAction: RateLimitAction;
  rateLimitBanMinutes: number;
  rateLimitExemptMods: boolean;

  // Bağlantı, Bot & PIN Güvenliği
  maxConnectionsPerIp: number;
  botGuardEnabled: boolean;
  minFormFillMs: number;
  bruteForceEnabled: boolean;
  bruteForceMaxAttempts: number;
  bruteForceLockMinutes: number;

  // Engelleme Varsayılanları
  defaultBanScope: DefaultBanScope;
}

export const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  profanityFilterEnabled: true,
  spamLinkFilterEnabled: true,
  rejectHtmlMarkup: true,
  customBlockedWords: [],

  rateLimitEnabled: true,
  rateLimitMaxPerSec: 10,
  rateLimitWarnings: 2,
  rateLimitAction: 'temp-ban',
  rateLimitBanMinutes: 5,
  rateLimitExemptMods: true,

  maxConnectionsPerIp: 10,
  botGuardEnabled: true,
  minFormFillMs: 600,
  bruteForceEnabled: false,
  bruteForceMaxAttempts: 5,
  bruteForceLockMinutes: 15,

  defaultBanScope: 'ip-and-device',
};

export function cloneDefaultSecuritySettings(): SecuritySettings {
  return {
    ...DEFAULT_SECURITY_SETTINGS,
    customBlockedWords: [...DEFAULT_SECURITY_SETTINGS.customBlockedWords],
  };
}

export function mergeWithDefaultSecuritySettings(
  raw?: Partial<SecuritySettings> | null
): SecuritySettings {
  const base = cloneDefaultSecuritySettings();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    customBlockedWords: Array.isArray(raw.customBlockedWords)
      ? raw.customBlockedWords.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
      : base.customBlockedWords,
  };
}

export interface BanRecordPublic {
  id: number;
  nickname: string | null;
  reason: string;
  scope: BanScope;
  createdAt: number;
  expiresAt: number | null;
  bannedBy: string | null;
  hasDeviceId: boolean;
  ipHint: string;
}

export interface AuditLogEntry {
  id: number;
  createdAt: number;
  actor: string;
  action: string;
  detail: string;
}

export interface ModDashboardState {
  authenticated: true;
  entryPin: string;
  entryPinEnabled: boolean;
  pendingQueue: PendingModerationItem[];
  waitingQueue: WaitingRoomEntry[];
  bannedCount: number;
  activeBans: BanRecordPublic[];
  bruteForceLockedCount: number;
  auditLogs: AuditLogEntry[];
  securitySettings: SecuritySettings;
  activeConnectionsCount: number;
}

export interface RoomPublicState {
  serverTime: number;
  countdownTargetIso: string;
  countdownTargetMs: number;
  celebrationTriggeredAt: number | null;
  tiktokLiveUrl: string;
  roomActive: boolean;
  roomPhase: RoomPhase;
  roomLocked: boolean;
  entryPinRequired: boolean;
  waitingRoomEnabled: boolean;
  safeModeEnabled: boolean;
  isPaused: boolean;
  bestN: BestNSetting;
  panicNotice: string | null;
  gameSettings: AllGameSettings;
  activeGame: GamePublicState | null;
  players: PlayerPublic[];
  currentGameLeaderboard: LeaderboardEntry[];
  overallLeaderboard: LeaderboardEntry[];
  podium: PodiumSummary | null;
  me: {
    playerId: string;
    nickname: string;
    avatarUrl?: string;
    isAfk: boolean;
    isWaitingApproval: boolean;
    isModeratorPlayer: boolean;
  } | null;
  mod?: ModDashboardState;
}

export const DEFAULT_TIKTOK_LIVE_URL = 'https://www.tiktok.com/@batinsafak/live';

export interface RateLimitWarningPayload {
  message: string;
  warningsRemaining: number;
}

export interface ActionAck {
  ok: boolean;
  code?: string;
  message?: string;
  reconnectToken?: string;
  modToken?: string;
  playerId?: string;
  nickname?: string;
  waitingApproval?: boolean;
  expiresAt?: number | null;
}

export interface ChatMessagePublic {
  id: string;
  senderId: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  isModerator: boolean;
  text: string;
  createdAt: number;
}

export interface VoicePeerPublic {
  peerId: string;
  playerId: string | null;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  isModerator: boolean;
  isMuted: boolean;
  isListenOnly: boolean;
  joinedAt: number;
}
