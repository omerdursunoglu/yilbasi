export const ARCADE_IDS = [
  'pulse',
  'poll',
  'lights',
  'word',
  'bid',
  'maze',
  'odd',
  'sum',
  'sort',
] as const;
export type ArcadeId = (typeof ARCADE_IDS)[number];
export type GameId = 'manifest-quiz' | ArcadeId;
export const GAME_CATEGORY_TABS = [
  { id: 'all', label: 'Tümü' },
  { id: 'party', label: 'Oda oyunları' },
  { id: 'focus', label: 'Dikkat' },
  { id: 'logic', label: 'Mantık' },
  { id: 'trivia-word', label: 'Bilgi & Söz' },
] as const;
export type GameCategoryId = (typeof GAME_CATEGORY_TABS)[number]['id'];
export const GAME_CATEGORY_MAP = {
  'manifest-quiz': 'trivia-word',
  pulse: 'focus',
  poll: 'party',
  lights: 'logic',
  word: 'trivia-word',
  bid: 'party',
  maze: 'logic',
  odd: 'focus',
  sum: 'logic',
  sort: 'focus',
} as const;
export function getGameCategory(gameId: GameId): Exclude<GameCategoryId, 'all'> {
  return GAME_CATEGORY_MAP[gameId] ?? 'trivia-word';
}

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
  'manifest-quiz': {
    id: 'manifest-quiz',
    title: 'Manifest Quiz',
    subtitle: 'Gerçek Manifam Testi • 2026 Güncel',
    description: 'Manifest’i ne kadar iyi tanıyorsun? Üst üste doğru cevaplarla seri çarpanını yükselt.',
    minPlayers: 1,
    badge: 'Bilgi',
    accentHex: '#C5DF3A',
  },
  pulse: {
    id: 'pulse',
    title: 'Neon Hafıza',
    subtitle: 'Hafıza',
    badge: 'Hafıza',
    description: 'Işıkların sırasını tekrarla. Her doğru konum puan getirir.',
    minPlayers: 1,
    accentHex: '#a78bfa',
  },
  poll: {
    id: 'poll',
    title: 'Chat Radarı',
    subtitle: 'Oylama',
    badge: 'Oylama',
    description: 'Kendi oyun tahmine dahil değil. Her yüzde puanlık sapma 2 puan götürür.',
    minPlayers: 3,
    accentHex: '#22d3ee',
  },
  lights: {
    id: 'lights',
    title: 'Gece Modu',
    subtitle: 'Bulmaca',
    badge: 'Bulmaca',
    description: 'Dokunduğun kare ve bitişik kareler değişir. Tüm ışıkları söndür.',
    minPlayers: 1,
    accentHex: '#facc15',
  },
  word: {
    id: 'word',
    title: 'Harf Karması',
    subtitle: 'Kelime',
    badge: 'Kelime',
    description: 'İpucundan kelimeyi bul. Harflere sırayla dokun.',
    minPlayers: 1,
    accentHex: '#fb7185',
  },
  bid: {
    id: 'bid',
    title: 'Tek Atış',
    subtitle: 'Blöf',
    badge: 'Blöf',
    description:
      'Tek başına seçilen en büyük sayı 100 puan. Diğer tek seçimler sayının 5 katını alır. Çakışanlar sıfır!',
    minPlayers: 3,
    accentHex: '#fb923c',
  },
  maze: {
    id: 'maze',
    title: 'Kaçış Rotası',
    subtitle: 'Rota',
    badge: 'Rota',
    description: 'Duvarlara çarpmadan yıldızı al ve bayrağa ulaş.',
    minPlayers: 1,
    accentHex: '#34d399',
  },
  odd: {
    id: 'odd',
    title: 'Kaçak Üçlü',
    subtitle: 'Dikkat',
    badge: 'Dikkat',
    description: 'Kalabalığın arasına karışan üç farklı simgeyi yakala.',
    minPlayers: 1,
    accentHex: '#f472b6',
  },
  sum: {
    id: 'sum',
    title: 'Tam Hesap',
    subtitle: 'Sayı',
    badge: 'Sayı',
    description: 'Üç taşı seçerek hedefi tuttur. Her bir fark 15 puan götürür.',
    minPlayers: 1,
    accentHex: '#a3e635',
  },
  sort: {
    id: 'sort',
    title: 'Ters Köşe',
    subtitle: 'Sıralama',
    badge: 'Sıralama',
    description: 'İşlemleri çöz ve sonuçlarına göre sırala. Yön her tur değişir.',
    minPlayers: 1,
    accentHex: '#60a5fa',
  },
};
export interface ManifestQuizSettings {
  questionCount: ManifestQuizQuestionCount;
  orderMode: ManifestQuizOrderMode;
  /** 0 = Moderatör geçene kadar süresiz */
  questionDurationSec: number;
  /** 0 = Moderatör geçene kadar süresiz (sohbet modu) */
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export type ArcadeSettings = Pick<
  ManifestQuizSettings,
  'questionDurationSec' | 'revealDurationSec' | 'autoAdvanceOnAllDone'
> & { rounds: number };
export type AllGameSettings = Record<ArcadeId, ArcadeSettings> & {
  'manifest-quiz': ManifestQuizSettings;
};
export const DEFAULT_GAME_SETTINGS: AllGameSettings = {
  'manifest-quiz': {
    questionCount: 15,
    orderMode: 'progressive',
    questionDurationSec: 15,
    revealDurationSec: 6,
    autoAdvanceOnAllDone: true,
  },
  pulse: { rounds: 5, questionDurationSec: 12, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  poll: { rounds: 5, questionDurationSec: 12, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  lights: { rounds: 5, questionDurationSec: 20, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  word: { rounds: 5, questionDurationSec: 20, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  bid: { rounds: 5, questionDurationSec: 12, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  maze: { rounds: 5, questionDurationSec: 20, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  odd: { rounds: 5, questionDurationSec: 12, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  sum: { rounds: 5, questionDurationSec: 12, revealDurationSec: 5, autoAdvanceOnAllDone: true },
  sort: { rounds: 5, questionDurationSec: 20, revealDurationSec: 5, autoAdvanceOnAllDone: true },
};
export function cloneDefaultGameSettings() {
  return structuredClone(DEFAULT_GAME_SETTINGS);
}
export function mergeWithDefaultGameSettings(raw?: Partial<AllGameSettings> | null) {
  const out = cloneDefaultGameSettings();
  for (const key of Object.keys(out) as GameId[]) Object.assign(out[key], raw?.[key]);
  return out;
}
export interface ArcadeBoard {
  prompt: string;
  tiles: string[];
  columns: number;
  count: number;
  preview?: number[];
  target?: number;
}
export interface ArcadePublicState extends ArcadeBoard {
  gameId: ArcadeId;
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  phase: 'preview' | 'question' | 'reveal' | 'finished';
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  mine: number[] | null;
  result?: { answer: string; points: number; stars: string[]; counts: number[]; solution: number[] };
}
export type GamePublicState = ManifestQuizPublicState | ArcadePublicState;
export interface PlayerPublic {
  id: string;
  nickname: string;
  avatarColor: string;
  avatarUrl?: string;
  isConnected: boolean;
  isAfk: boolean;
  isBot?: boolean;
  isTestSeat?: boolean;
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
  isBot?: boolean;
  isTestSeat?: boolean;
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
  leaguePointsAwarded: Array<{
    playerId: string;
    nickname: string;
    rank: number;
    leaguePoints: number;
  }>;
}

export interface PendingModerationItem {
  id: string;
  playerId: string;
  nickname: string;
  gameId: GameId;
  roundId: string;
  kind:
    | 'manifest'
    | 'common-mind-answer'
    | 'emoji-guess'
    | 'panic-word'
    | 'silent-agent-clue'
    | 'bluff-master-lie'
    | 'chaos-duel-answer'
    | 'wavelength-clue';
  text: string;
  createdAt: number;
}

export interface WaitingRoomEntry {
  id: string;
  nickname: string;
  requestedAt: number;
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
  raw?: Partial<SecuritySettings> | null,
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
  botCount: number;
  botsAutoAnswer: boolean;
  testSeatCount: number;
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
  pausedAt: number | null;
  gameRecords: Partial<Record<GameId, number>>;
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
