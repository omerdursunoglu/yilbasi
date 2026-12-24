export const ARCADE_IDS = ['onu', 'tombala', 'isim', 'vampir'] as const;
export type ArcadeId = (typeof ARCADE_IDS)[number];
export type GameId = 'manifest-quiz' | ArcadeId;
export const GAME_CATEGORY_TABS = [
  { id: 'all', label: 'Tümü' },
  { id: 'party', label: 'Oda oyunları' },
  { id: 'trivia-word', label: 'Bilgi & Söz' },
] as const;
export type GameCategoryId = (typeof GAME_CATEGORY_TABS)[number]['id'];
export const GAME_CATEGORY_MAP = {
  'manifest-quiz': 'trivia-word',
  onu: 'party',
  tombala: 'party',
  isim: 'trivia-word',
  vampir: 'party',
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
    description:
      'Manifest’i ne kadar iyi tanıyorsun? Üst üste doğru cevaplarla seri çarpanını yükselt.',
    minPlayers: 1,
    badge: 'Bilgi',
    accentHex: '#C5DF3A',
  },
  onu: {
    id: 'onu',
    title: 'ONU',
    subtitle: 'Kart · 2+ kişi',
    badge: 'Kart',
    description:
      'Ortadaki kartla aynı renkte veya aynı sayıda bir karta dokun. 10 her kartla eşleşir. Elini ilk bitiren kazanır.',
    minPlayers: 2,
    accentHex: '#FAC5B4',
  },
  tombala: {
    id: 'tombala',
    title: 'Tombala',
    subtitle: 'Şans · 1+ kişi',
    badge: 'Şans',
    description:
      '90 taş, üç sıra. Taşlar otomatik işaretlenir. İki çinkodan sonra ilk dolan kart tombala yapar.',
    minPlayers: 1,
    accentHex: '#B6EADB',
  },
  isim: {
    id: 'isim',
    title: 'İsim Şehir',
    subtitle: 'Kelime · 2+ kişi',
    badge: 'Kelime',
    description: 'Beş kategoriyi aynı harfle doldur. Şüpheli cevaba itiraz et, kararı masa versin.',
    minPlayers: 2,
    accentHex: '#FFDE8F',
  },
  vampir: {
    id: 'vampir',
    title: 'Vampir Köylü',
    subtitle: 'Gizli rol · 4+ kişi',
    badge: 'Gizli rol',
    description:
      'Gece rolünü kullan, gündüz köyle tartış. Vampirleri sayıları köylülere yetişmeden bul.',
    minPlayers: 4,
    accentHex: '#D5C4FF',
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
  onu: { rounds: 1, questionDurationSec: 20, revealDurationSec: 10, autoAdvanceOnAllDone: true },
  tombala: { rounds: 1, questionDurationSec: 5, revealDurationSec: 10, autoAdvanceOnAllDone: true },
  isim: { rounds: 3, questionDurationSec: 60, revealDurationSec: 10, autoAdvanceOnAllDone: true },
  vampir: { rounds: 1, questionDurationSec: 35, revealDurationSec: 10, autoAdvanceOnAllDone: true },
};
export function cloneDefaultGameSettings() {
  return structuredClone(DEFAULT_GAME_SETTINGS);
}
export function mergeWithDefaultGameSettings(raw?: Partial<AllGameSettings> | null) {
  const out = cloneDefaultGameSettings();
  for (const key of Object.keys(out) as GameId[]) Object.assign(out[key], raw?.[key]);
  return out;
}
export type Role = 'Vampir' | 'Şifacı' | 'Kâhin' | 'Köylü';
export type Stage = 'yaz' | 'incele' | 'oyla' | 'gece' | 'gündüz' | 'çekiliş' | 'hamle' | 'sonuç';
export interface Entry {
  key: string;
  owner: string;
  category: number;
  text: string;
  challenger?: string;
  yes: number;
  no: number;
  vote?: string;
  points?: number;
}
export interface ArcadePublicState {
  gameId: ArcadeId;
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  phase: 'question' | 'reveal' | 'finished';
  stage: Stage;
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  me: string;
  players: { id: string; name: string; alive: boolean; count: number; role?: Role; points: number }[];
  hand: number[];
  piles: number[];
  cardCue?: 'shuffle' | 'play' | 'draw';
  turn: string;
  drawn: number[];
  log: string[];
  letter: string;
  entries: Entry[];
  answers?: string[];
  role?: Role;
  clue: string;
  targets: string[];
  choice?: string;
  day: number;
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
  practice?: boolean;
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
