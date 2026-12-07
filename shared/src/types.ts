export type GameId =
  | 'manifest-arena'
  | 'manifest-quiz'
  | 'who-manifested'
  | 'common-mind'
  | 'emoji-cipher'
  | 'who-among-us'
  | 'midnight-panic'
  | 'silent-agent'
  | 'bluff-master'
  | 'chaos-duel'
  | 'share-or-steal'
  | 'cursed-gifts'
  | 'blind-ranking'
  | 'closest-shot'
  | 'wavelength'
  | 'catch-lyrics'
  | 'pixel-draw';

export type GameCategoryId =
  | 'all'
  | 'bluff-chaos'
  | 'reflex-luck'
  | 'taste-guess'
  | 'trivia-word';

export const GAME_CATEGORY_TABS: Array<{ id: GameCategoryId; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'bluff-chaos', label: 'Blöf & Kaos' },
  { id: 'reflex-luck', label: 'Refleks & Şans' },
  { id: 'taste-guess', label: 'Zevk & Tahmin' },
  { id: 'trivia-word', label: 'Bilgi & Söz' },
];

export const GAME_CATEGORY_MAP: Record<GameId, Exclude<GameCategoryId, 'all'>> = {
  'manifest-arena': 'trivia-word',
  'manifest-quiz': 'trivia-word',
  'emoji-cipher': 'trivia-word',
  'who-manifested': 'bluff-chaos',
  'who-among-us': 'bluff-chaos',
  'silent-agent': 'bluff-chaos',
  'bluff-master': 'bluff-chaos',
  'chaos-duel': 'bluff-chaos',
  'share-or-steal': 'bluff-chaos',
  'midnight-panic': 'reflex-luck',
  'cursed-gifts': 'reflex-luck',
  'common-mind': 'taste-guess',
  'blind-ranking': 'taste-guess',
  'closest-shot': 'taste-guess',
  wavelength: 'taste-guess',
  'catch-lyrics': 'trivia-word',
  'pixel-draw': 'reflex-luck',
};

export function getGameCategory(gameId: GameId): Exclude<GameCategoryId, 'all'> {
  return GAME_CATEGORY_MAP[gameId] ?? 'trivia-word';
}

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
  'silent-agent': {
    id: 'silent-agent',
    title: 'Sessiz Ajan',
    subtitle: 'Gizli Kelime & Casus Avı',
    description: 'Herkese aynı kelime, ajana yakın kelime gider! Tek kelimelik ipucu yaz, kartları etiketle, ajanı yakala!',
    minPlayers: 3,
    badge: 'Blöf & Kaos',
    accentHex: '#EC5298',
  },
  'bluff-master': {
    id: 'bluff-master',
    title: 'Salla Bakalım',
    subtitle: 'Gerçek Gibi Yalan Uydur',
    description: 'Şaşırtıcı boşluklu soruya inandırıcı bir yalan salla! Gerçeği bul +150, herkesi kandır +100 puan kap!',
    minPlayers: 2,
    badge: 'Blöf & Kaos',
    accentHex: '#F59E0B',
  },
  'chaos-duel': {
    id: 'chaos-duel',
    title: 'Kaos Düellosu',
    subtitle: 'Anonim VS Sahne Kapışması',
    description: 'İkili eşleşmede en komik cevabı yaz, VS sahnesine çık! %75+ oyla NAKAVT bonusu kazan!',
    minPlayers: 2,
    badge: 'Blöf & Kaos',
    accentHex: '#9333EA',
  },
  'share-or-steal': {
    id: 'share-or-steal',
    title: 'Paylaş ya da Çal',
    subtitle: 'Sessiz Blöf & İkilem',
    description: '2’şerli eşleş, hazır blöf kartını gönder ve 200 puan için gizlice Paylaş ya da Çal seç!',
    minPlayers: 2,
    badge: 'Blöf',
    accentHex: '#E11D48',
  },
  'cursed-gifts': {
    id: 'cursed-gifts',
    title: 'Lanetli Hediye Kutuları',
    subtitle: 'Risk Al ya da Kasaya Çekil',
    description: '12 kutudan 9’u ödül, 3’ü 2026 Laneti! Her kutudan önce devam et ya da puanını kasaya kilitle.',
    minPlayers: 1,
    badge: 'Şans',
    accentHex: '#F59E0B',
  },
  'blind-ranking': {
    id: 'blind-ranking',
    title: 'Kör Sıralama',
    subtitle: '1-5 Arası Kör Liste',
    description: 'Sıradaki öğeyi bilmeden 1-5 yuvalarına yerleştir! Grubun ortak sıralamasını yakala.',
    minPlayers: 1,
    badge: 'Sıralama',
    accentHex: '#8B5CF6',
  },
  'closest-shot': {
    id: 'closest-shot',
    title: 'Yakın Atış',
    subtitle: 'Sayı Doğrusu Tahmin Radarı',
    description: 'Sayısal soruya en yakın tahmini yap! Gerçek değer radarda açılır, tam isabet +100 bonus.',
    minPlayers: 1,
    badge: 'Tahmin',
    accentHex: '#0EA5E9',
  },
  wavelength: {
    id: 'wavelength',
    title: 'Dalga Boyu',
    subtitle: 'Zevk & Tahmin • Frekans',
    description: 'Medyum gizli hedefi 1–4 kelimelik ipucuyla anlatır; herkes ibreyi sürükleyip doğru frekansı yakalar!',
    minPlayers: 2,
    badge: 'Zevk & Tahmin',
    accentHex: '#9D4EDD',
  },
  'catch-lyrics': {
    id: 'catch-lyrics',
    title: 'Sözleri Yakala',
    subtitle: 'Bilgi & Söz • Hızlı Dokunuş',
    description: 'Klavye yok! Karışık gelen Manifest, Türkçe pop ve yılbaşı sözlerini parmak hızıyla doğru sıraya diz!',
    minPlayers: 1,
    badge: 'Bilgi & Söz',
    accentHex: '#C91868',
  },
  'pixel-draw': {
    id: 'pixel-draw',
    title: '10x10 Piksel Çizim',
    subtitle: 'Refleks & Şans • Canlı Çiz & Bil',
    description: 'Çizen 10x10 piksel tuvalde canlı çizer, diğerleri yazım hatası toleransıyla ilk bilen olmaya yarışır!',
    minPlayers: 2,
    badge: 'Refleks & Şans',
    accentHex: '#06D6A0',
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

export interface SilentAgentSettings {
  rounds: number;
  secretMode: boolean;
  clueDurationSec: number;
  voteDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface BluffMasterSettings {
  rounds: number;
  writingDurationSec: number;
  votingDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface ChaosDuelSettings {
  rounds: number;
  writingDurationSec: number;
  votingDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface ShareOrStealSettings {
  rounds: number;
  bluffDurationSec: number;
  decisionDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface CursedGiftsSettings {
  rounds: number;
  decisionDurationSec: number;
  roundOverDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface BlindRankingSettings {
  rounds: number;
  itemDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface ClosestShotSettings {
  rounds: number;
  answeringDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface WavelengthSettings {
  rounds: number;
  clueDurationSec: number;
  guessDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface CatchLyricsSettings {
  rounds: number;
  roundDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface PixelDrawSettings {
  rounds: number;
  drawDurationSec: number;
  revealDurationSec: number;
  autoAdvanceOnAllDone: boolean;
}

export interface AllGameSettings {
  'manifest-arena': ManifestArenaSettings;
  'manifest-quiz': ManifestQuizSettings;
  'who-manifested': WhoManifestedSettings;
  'common-mind': CommonMindSettings;
  'emoji-cipher': EmojiCipherSettings;
  'who-among-us': WhoAmongUsSettings;
  'midnight-panic': MidnightPanicSettings;
  'silent-agent': SilentAgentSettings;
  'bluff-master': BluffMasterSettings;
  'chaos-duel': ChaosDuelSettings;
  'share-or-steal': ShareOrStealSettings;
  'cursed-gifts': CursedGiftsSettings;
  'blind-ranking': BlindRankingSettings;
  'closest-shot': ClosestShotSettings;
  wavelength: WavelengthSettings;
  'catch-lyrics': CatchLyricsSettings;
  'pixel-draw': PixelDrawSettings;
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
  'silent-agent': {
    rounds: 3,
    secretMode: false,
    clueDurationSec: 20,
    voteDurationSec: 25,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'bluff-master': {
    rounds: 5,
    writingDurationSec: 25,
    votingDurationSec: 15,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'chaos-duel': {
    rounds: 3,
    writingDurationSec: 25,
    votingDurationSec: 12,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'share-or-steal': {
    rounds: 3,
    bluffDurationSec: 6,
    decisionDurationSec: 10,
    revealDurationSec: 8,
    autoAdvanceOnAllDone: true,
  },
  'cursed-gifts': {
    rounds: 3,
    decisionDurationSec: 6,
    roundOverDurationSec: 8,
    autoAdvanceOnAllDone: true,
  },
  'blind-ranking': {
    rounds: 3,
    itemDurationSec: 8,
    revealDurationSec: 10,
    autoAdvanceOnAllDone: true,
  },
  'closest-shot': {
    rounds: 6,
    answeringDurationSec: 15,
    revealDurationSec: 10,
    autoAdvanceOnAllDone: true,
  },
  wavelength: {
    rounds: 5,
    clueDurationSec: 20,
    guessDurationSec: 15,
    revealDurationSec: 0,
    autoAdvanceOnAllDone: true,
  },
  'catch-lyrics': {
    rounds: 8,
    roundDurationSec: 12,
    revealDurationSec: 5,
    autoAdvanceOnAllDone: true,
  },
  'pixel-draw': {
    rounds: 5,
    drawDurationSec: 40,
    revealDurationSec: 5,
    autoAdvanceOnAllDone: true,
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
    'silent-agent': { ...DEFAULT_GAME_SETTINGS['silent-agent'] },
    'bluff-master': { ...DEFAULT_GAME_SETTINGS['bluff-master'] },
    'chaos-duel': { ...DEFAULT_GAME_SETTINGS['chaos-duel'] },
    'share-or-steal': { ...DEFAULT_GAME_SETTINGS['share-or-steal'] },
    'cursed-gifts': { ...DEFAULT_GAME_SETTINGS['cursed-gifts'] },
    'blind-ranking': { ...DEFAULT_GAME_SETTINGS['blind-ranking'] },
    'closest-shot': { ...DEFAULT_GAME_SETTINGS['closest-shot'] },
    wavelength: { ...DEFAULT_GAME_SETTINGS.wavelength },
    'catch-lyrics': { ...DEFAULT_GAME_SETTINGS['catch-lyrics'] },
    'pixel-draw': { ...DEFAULT_GAME_SETTINGS['pixel-draw'] },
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
    'silent-agent': { ...base['silent-agent'], ...(raw['silent-agent'] ?? {}) },
    'bluff-master': { ...base['bluff-master'], ...(raw['bluff-master'] ?? {}) },
    'chaos-duel': { ...base['chaos-duel'], ...(raw['chaos-duel'] ?? {}) },
    'share-or-steal': { ...base['share-or-steal'], ...(raw['share-or-steal'] ?? {}) },
    'cursed-gifts': { ...base['cursed-gifts'], ...(raw['cursed-gifts'] ?? {}) },
    'blind-ranking': { ...base['blind-ranking'], ...(raw['blind-ranking'] ?? {}) },
    'closest-shot': { ...base['closest-shot'], ...(raw['closest-shot'] ?? {}) },
    wavelength: { ...base.wavelength, ...(raw.wavelength ?? {}) },
    'catch-lyrics': { ...base['catch-lyrics'], ...(raw['catch-lyrics'] ?? {}) },
    'pixel-draw': { ...base['pixel-draw'], ...(raw['pixel-draw'] ?? {}) },
  };
}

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

export type SilentAgentTag = 'too-general' | 'super-suspicious' | 'definitely-innocent';

export interface SilentAgentClueCardPublic {
  playerId: string;
  nickname: string;
  clue: string;
  tagCounts: Record<SilentAgentTag, number>;
  myTag: SilentAgentTag | null;
}

export interface SilentAgentPublicState {
  gameId: 'silent-agent';
  phase: 'clue' | 'voting' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  secretMode: boolean;
  myWord: string | null;
  myIsAgent: boolean | null;
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  pendingModerationCount: number;
  myClueStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  myClueText: string | null;
  cards: SilentAgentClueCardPublic[];
  votedPlayerIds: string[];
  myVoteTargetId: string | null;
  reveal?: {
    mainWord: string;
    agentWord: string;
    agentIds: string[];
    agentNicknames: string[];
    caughtAgentIds: string[];
    voteTally: Array<{
      playerId: string;
      nickname: string;
      votes: number;
      isAgent: boolean;
    }>;
    winners: Array<{ playerId: string; nickname: string; points: number; role: 'innocent' | 'agent' }>;
  };
}

export interface BluffMasterChoicePublic {
  choiceId: string;
  text: string;
  isMine: boolean;
}

export interface BluffMasterPublicState {
  gameId: 'bluff-master';
  phase: 'writing' | 'voting' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  prompt: string;
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  pendingModerationCount: number;
  myLieStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  myLieText: string | null;
  gotPreBonus: boolean;
  choices: BluffMasterChoicePublic[];
  votedPlayerIds: string[];
  myVoteChoiceId: string | null;
  reveal?: {
    realAnswer: string;
    funFact?: string;
    choices: Array<{
      choiceId: string;
      text: string;
      isTruth: boolean;
      authorId: string | null;
      authorNickname: string | null;
      fooledPlayers: Array<{ playerId: string; nickname: string }>;
    }>;
    roundWinners: Array<{ playerId: string; nickname: string; points: number }>;
  };
}

export interface ChaosDuelSubmissionPublic {
  submissionId: string;
  text: string;
}

export interface ChaosDuelPublicState {
  gameId: 'chaos-duel';
  phase: 'writing' | 'voting' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  startedAt: number;
  endsAt: number | null;
  myMatchupId: string | null;
  myPrompt: string | null;
  mySubmissionStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  mySubmissionText: string | null;
  submittedPlayerIds: string[];
  pendingModerationCount: number;
  currentMatchup: {
    matchupId: string;
    index: number;
    total: number;
    prompt: string;
    isParticipant: boolean;
    submissions: ChaosDuelSubmissionPublic[];
    votedPlayerIds: string[];
    myVoteSubmissionId: string | null;
  } | null;
  reveal?: {
    matchupId: string;
    prompt: string;
    totalVotes: number;
    knockoutAwarded: boolean;
    results: Array<{
      submissionId: string;
      authorId: string;
      authorNickname: string;
      text: string;
      votes: number;
      percentage: number;
      pointsAwarded: number;
      isWinner: boolean;
      isKnockout: boolean;
    }>;
  };
}

export type ShareOrStealChoice = 'share' | 'steal';
export type ShareOrStealVipPrediction = 'both-share' | 'one-steals' | 'both-steal';

export const SHARE_OR_STEAL_BLUFF_CARDS: readonly string[] = [
  'Söz, paylaşıyorum 🤝',
  'Bana hiç güvenme 😈',
  'İkimiz de kazanalım ✨',
  'Gözümü kararttım 🔥',
];

export interface ShareOrStealPublicState {
  gameId: 'share-or-steal';
  phase: 'bluff' | 'decision' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  startedAt: number;
  endsAt: number | null;
  myPair: {
    pairId: string;
    partnerId: string;
    partnerNickname: string;
    myBluffIndex: number | null;
    partnerBluffIndex: number | null;
    myChoice: ShareOrStealChoice | null;
    partnerDecided: boolean;
  } | null;
  isVipSpectator: boolean;
  vipFeaturedPair: {
    pairId: string;
    playerAId: string;
    playerANickname: string;
    playerBId: string;
    playerBNickname: string;
  } | null;
  myVipPrediction: ShareOrStealVipPrediction | null;
  decidedPlayerIds: string[];
  reveal?: {
    pairs: Array<{
      pairId: string;
      playerAId: string;
      playerANickname: string;
      playerAChoice: ShareOrStealChoice | null;
      playerAPoints: number;
      playerBId: string;
      playerBNickname: string;
      playerBChoice: ShareOrStealChoice | null;
      playerBPoints: number;
      outcome: ShareOrStealVipPrediction | 'incomplete';
    }>;
    vipResult: {
      playerId: string;
      nickname: string;
      prediction: ShareOrStealVipPrediction | null;
      won: boolean;
      points: number;
    } | null;
  };
}

export type CursedGiftBoxReward =
  | { kind: 'points'; value: number; label: string }
  | { kind: 'multiplier'; value: 2; label: 'x2' }
  | { kind: 'bomb'; label: '2026 Laneti' };

export const CURSED_GIFTS_REACTION_EMOJIS = ['😂', '😱', '🔥', '💸'] as const;
export type CursedGiftsReactionEmoji = (typeof CURSED_GIFTS_REACTION_EMOJIS)[number];

export interface CursedGiftsPublicState {
  gameId: 'cursed-gifts';
  phase: 'choosing' | 'round-over' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  startedAt: number;
  endsAt: number | null;
  stepNumber: number;
  pot: number;
  openedBoxes: Array<{
    boxIndex: number;
    reward: CursedGiftBoxReward;
  }>;
  lastOpenedBox: {
    boxIndex: number;
    reward: CursedGiftBoxReward;
  } | null;
  inRoundPlayerIds: string[];
  cashedOutPlayers: Array<{
    playerId: string;
    nickname: string;
    points: number;
  }>;
  eliminatedPlayerIds: string[];
  myStatus: 'active' | 'cashed-out' | 'eliminated' | 'spectator';
  myDecision: 'continue' | 'cash-out' | null;
  decidedPlayerIds: string[];
  reactions: Array<{
    id: string;
    playerId: string;
    nickname: string;
    emoji: CursedGiftsReactionEmoji;
    at: number;
  }>;
  revealedAllBoxes?: Array<{
    boxIndex: number;
    reward: CursedGiftBoxReward;
    wasOpened: boolean;
  }>;
}

export interface BlindRankingPublicState {
  gameId: 'blind-ranking';
  phase: 'placing' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  theme: string;
  itemIndex: number;
  totalItems: number;
  currentItem: string | null;
  startedAt: number;
  endsAt: number | null;
  mySlots: Record<number, string>;
  placedCurrentItemPlayerIds: string[];
  reveal?: {
    consensus: Array<{
      rank: number;
      item: string;
      avgSlot: number;
    }>;
    myScore: number;
    myPlacements: Array<{
      item: string;
      mySlot: number;
      consensusRank: number;
      points: number;
    }>;
    topScorers: Array<{
      playerId: string;
      nickname: string;
      points: number;
    }>;
    marginalPlayer: {
      playerId: string;
      nickname: string;
      distance: number;
    } | null;
  };
}

export interface ClosestShotPublicState {
  gameId: 'closest-shot';
  phase: 'answering' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  question: {
    id: string;
    category: string;
    prompt: string;
    unit: string;
  };
  startedAt: number;
  endsAt: number | null;
  submittedPlayerIds: string[];
  myGuess: number | null;
  reveal?: {
    answer: number;
    unit: string;
    funFact: string;
    minValue: number;
    maxValue: number;
    entries: Array<{
      playerId: string;
      nickname: string;
      guess: number;
      distance: number;
      rank: number;
      points: number;
      exactBonus: boolean;
    }>;
  };
}

export interface WavelengthPublicState {
  gameId: 'wavelength';
  phase: 'medium-clue' | 'guessing' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  scale: { left: string; right: string };
  mediumId: string;
  mediumNickname: string;
  clue: string | null;
  clueStatus: 'none' | 'pending-mod' | 'approved' | 'rejected';
  targetForMedium: number | null;
  startedAt: number;
  endsAt: number | null;
  guessedPlayerIds: string[];
  myGuess: number | null;
  reveal?: {
    target: number;
    guesses: Array<{
      playerId: string;
      nickname: string;
      value: number;
      distance: number;
      points: number;
      tier: 'bullseye' | 'close' | 'edge' | 'miss';
    }>;
    mediumPoints: number;
    averageDistance: number | null;
  };
}

export interface CatchLyricsPublicState {
  gameId: 'catch-lyrics';
  phase: 'playing' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  context: string;
  shuffledWords: string[];
  wordCount: number;
  startedAt: number;
  endsAt: number | null;
  solvedPlayerIds: string[];
  myResult: {
    submitted: boolean;
    isCorrect: boolean;
    pointsAwarded: number;
    rank: number | null;
  } | null;
  reveal?: {
    correctPhrase: string;
    context: string;
    winners: Array<{
      playerId: string;
      nickname: string;
      points: number;
      rank: number;
      elapsedMs: number;
    }>;
  };
}

export interface PixelDrawPublicState {
  gameId: 'pixel-draw';
  phase: 'drawing' | 'reveal' | 'finished';
  roundId: string;
  roundNumber: number;
  totalRounds: number;
  drawerId: string;
  drawerNickname: string;
  category: string;
  pixels: number[];
  secretWordForDrawer: string | null;
  startedAt: number;
  endsAt: number | null;
  solvedPlayerIds: string[];
  mySolved: boolean;
  notifications: Array<{
    id: string;
    playerId: string;
    nickname: string;
    type: 'solved' | 'wrong-guess';
    text: string;
    at: number;
  }>;
  reveal?: {
    word: string;
    category: string;
    solvedBy: Array<{ playerId: string; nickname: string; points: number; rank: number }>;
    drawerPoints: number;
  };
}

export type GamePublicState =
  | ManifestArenaPublicState
  | ManifestQuizPublicState
  | WhoManifestedPublicState
  | CommonMindPublicState
  | EmojiCipherPublicState
  | WhoAmongUsPublicState
  | MidnightPanicPublicState
  | SilentAgentPublicState
  | BluffMasterPublicState
  | ChaosDuelPublicState
  | ShareOrStealPublicState
  | CursedGiftsPublicState
  | BlindRankingPublicState
  | ClosestShotPublicState
  | WavelengthPublicState
  | CatchLyricsPublicState
  | PixelDrawPublicState;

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
