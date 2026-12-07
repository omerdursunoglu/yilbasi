import crypto from 'node:crypto';
import {
  cloneDefaultGameSettings,
  cloneDefaultSecuritySettings,
  computeGamePlacements,
  computeOverallScoreForPlayer,
  COUNTDOWN_TARGET_ISO,
  COUNTDOWN_TARGET_MS,
  DEFAULT_GAME_SETTINGS,
  DEFAULT_TIKTOK_LIVE_URL,
  GAME_CATALOG,
  GameSettingsUpdatePayloadSchema,
  mergeWithDefaultGameSettings,
  mergeWithDefaultSecuritySettings,
  sortLeaderboardEntries,
  type ActionAck,
  type AllGameSettings,
  type BanRecordPublic,
  type BanScope,
  type BestNSetting,
  type ChatMessagePublic,
  type CompletedGameRecord,
  type GameActionInput,
  type GameId,
  type GamePublicState,
  type LeaderboardEntry,
  type ManifestArenaCategory,
  type ModActionInput,
  type PendingModerationItem,
  type PlayerJoinInput,
  type PlayerPublic,
  type PodiumSummary,
  type RoomPhase,
  type RoomPublicState,
  type SecuritySettings,
  type WaitingRoomEntry,
} from '@yilbasi/shared';
import type { GameInitOptions, GameModule, GameRuntimeContext } from '../games/GameModule.js';
import { manifestArenaModule, type ManifestArenaInternalState } from '../games/manifestArena.js';
import {
  enrichManifestQuizNicknames,
  manifestQuizModule,
  type ManifestQuizInternalState,
} from '../games/manifestQuiz.js';
import {
  enrichWhoManifestedCandidates,
  whoManifestedModule,
  type WhoManifestedInternalState,
} from '../games/whoManifested.js';
import {
  commonMindModule,
  enrichCommonMindNicknames,
  type CommonMindInternalState,
} from '../games/commonMind.js';
import {
  emojiCipherModule,
  enrichEmojiCipherNicknames,
  type EmojiCipherInternalState,
} from '../games/emojiCipher.js';
import {
  enrichWhoAmongUsNicknames,
  whoAmongUsModule,
  type WhoAmongUsInternalState,
} from '../games/whoAmongUs.js';
import {
  enrichMidnightPanicNicknames,
  midnightPanicModule,
  type MidnightPanicInternalState,
} from '../games/midnightPanic.js';
import {
  silentAgentModule,
  type SilentAgentInternalState,
} from '../games/silentAgent.js';
import {
  bluffMasterModule,
  type BluffMasterInternalState,
} from '../games/bluffMaster.js';
import {
  chaosDuelModule,
  type ChaosDuelInternalState,
} from '../games/chaosDuel.js';
import {
  enrichShareOrStealNicknames,
  shareOrStealModule,
  type ShareOrStealInternalState,
} from '../games/shareOrSteal.js';
import {
  cursedGiftsModule,
  enrichCursedGiftsNicknames,
  type CursedGiftsInternalState,
} from '../games/cursedGifts.js';
import {
  blindRankingModule,
  enrichBlindRankingNicknames,
  type BlindRankingInternalState,
} from '../games/blindRanking.js';
import {
  closestShotModule,
  enrichClosestShotNicknames,
  type ClosestShotInternalState,
} from '../games/closestShot.js';
import {
  enrichWavelengthNicknames,
  wavelengthModule,
  type WavelengthInternalState,
} from '../games/wavelength.js';
import {
  enrichCatchLyricsNicknames,
  catchLyricsModule,
  type CatchLyricsInternalState,
} from '../games/catchLyrics.js';
import {
  enrichPixelDrawNicknames,
  pixelDrawModule,
  type PixelDrawInternalState,
} from '../games/pixelDraw.js';
import type { AvatarStore } from '../persistence/avatarStore.js';
import { PersistenceStore } from '../persistence/sqlite.js';
import { signReconnectToken, verifyReconnectToken } from '../security/auth.js';
import { verifyJoinBotGuard } from '../security/rateLimit.js';
import { validateNickname, validateUserContent } from '../security/sanitizer.js';
import { BotRunner } from './botRunner.js';

type AnyGameInternalState =
  | ManifestArenaInternalState
  | ManifestQuizInternalState
  | WhoManifestedInternalState
  | CommonMindInternalState
  | EmojiCipherInternalState
  | WhoAmongUsInternalState
  | MidnightPanicInternalState
  | SilentAgentInternalState
  | BluffMasterInternalState
  | ChaosDuelInternalState
  | ShareOrStealInternalState
  | CursedGiftsInternalState
  | BlindRankingInternalState
  | ClosestShotInternalState
  | WavelengthInternalState
  | CatchLyricsInternalState
  | PixelDrawInternalState;

const GAME_MODULES: { [K in GameId]: GameModule<Extract<AnyGameInternalState, { gameId: K }>> } = {
  'manifest-arena': manifestArenaModule,
  'manifest-quiz': manifestQuizModule,
  'who-manifested': whoManifestedModule,
  'common-mind': commonMindModule,
  'emoji-cipher': emojiCipherModule,
  'who-among-us': whoAmongUsModule,
  'midnight-panic': midnightPanicModule,
  'silent-agent': silentAgentModule,
  'bluff-master': bluffMasterModule,
  'chaos-duel': chaosDuelModule,
  'share-or-steal': shareOrStealModule,
  'cursed-gifts': cursedGiftsModule,
  'blind-ranking': blindRankingModule,
  'closest-shot': closestShotModule,
  wavelength: wavelengthModule,
  'catch-lyrics': catchLyricsModule,
  'pixel-draw': pixelDrawModule,
};

const AVATAR_PALETTE = [
  '#FF2E93',
  '#FFD166',
  '#9D4EDD',
  '#06D6A0',
  '#FF70A6',
  '#4CC9F0',
  '#F77F00',
  '#B5179E',
];

export interface PlayerRecord {
  id: string;
  nickname: string;
  normalizedNickname: string;
  avatarColor: string;
  avatarUrl?: string;
  ipHash: string;
  deviceId: string;
  isConnected: boolean;
  isAfk: boolean;
  isBot?: boolean;
  isTestSeat?: boolean;
  consecutiveMissedRounds: number;
  isModeratorPlayer: boolean;
  currentGameScore: number;
  participatedCurrentGame: boolean;
  joinedAt: number;
}

interface WaitingRecord {
  id: string;
  nickname: string;
  normalizedNickname: string;
  avatarUrl?: string;
  ipHash: string;
  deviceId: string;
  requestedAt: number;
  isModeratorPlayer: boolean;
}

interface PersistedRoomSnapshot {
  roomEpoch: string;
  roomActive?: boolean;
  roomPhase: RoomPhase;
  roomLocked: boolean;
  waitingRoomEnabled: boolean;
  safeModeEnabled: boolean;
  bestN: BestNSetting;
  gameSettings?: Partial<AllGameSettings>;
  securitySettings?: Partial<SecuritySettings>;
  customModeratorPin?: string | null;
  entryPin?: string | null;
  entryPinEnabled?: boolean;
  celebrationTriggeredAt: number | null;
  celebrationAutoTriggered: boolean;
  tiktokLiveUrl?: string;
  players: Array<Omit<PlayerRecord, 'isConnected'>>;
  completedGames: CompletedGameRecord[];
  podium: PodiumSummary | null;
  activeGame: AnyGameInternalState | null;
}

export interface RoomBroadcaster {
  onStateChanged: () => void;
  onRoomClosed?: () => void;
  onChatCleared?: () => void;
  onChatDeleted?: (messageId: string) => void;
  onPlayerAdmitted?: (waitingId: string, payload: { playerId: string; reconnectToken: string }) => void;
  onPlayerRemoved?: (playerId: string) => void;
  onPlayerBanned?: (
    playerId: string,
    ipHash: string,
    deviceId: string,
    scope: BanScope,
    reason: string,
    expiresAt: number | null
  ) => void;
}

export class RoomManager {
  private readonly store: PersistenceStore;
  private readonly jwtSecret: string;
  private readonly broadcaster: RoomBroadcaster;
  private readonly avatarStore?: AvatarStore;

  private roomEpoch: string;
  private roomActive = false;
  private roomPhase: RoomPhase = 'lobby';
  private roomLocked = false;
  private waitingRoomEnabled = false;
  private safeModeEnabled = true; // Varsayılan: AÇIK
  private isPaused = false;
  private pausedAt: number | null = null;
  private bestN: BestNSetting = 3;
  private gameSettings: AllGameSettings = cloneDefaultGameSettings();
  private securitySettings: SecuritySettings = cloneDefaultSecuritySettings();
  private customModeratorPin: string | null = null;
  private entryPin: string = String(crypto.randomInt(1000, 10000));
  private entryPinEnabled = true;
  private panicNotice: string | null = null;
  private celebrationTriggeredAt: number | null = null;
  private celebrationAutoTriggered = false;
  private tiktokLiveUrl = DEFAULT_TIKTOK_LIVE_URL;

  private readonly players = new Map<string, PlayerRecord>();
  private readonly waitingQueue = new Map<string, WaitingRecord>();
  private readonly pendingModeration: PendingModerationItem[] = [];
  private readonly chatMessages: ChatMessagePublic[] = [];
  private completedGames: CompletedGameRecord[] = [];
  private podium: PodiumSummary | null = null;
  private lastGamePodium: PodiumSummary | null = null;
  private activeGame: AnyGameInternalState | null = null;
  private readonly botRunner = new BotRunner();
  private botsAutoAnswer = true;

  private activeConnectionsCountProvider: () => number = () => 0;
  private bruteForceLockedCountProvider: () => number = () => 0;
  private clearBruteForceLocksProvider: () => number = () => 0;
  private onSecuritySettingsChangedHook?: (settings: SecuritySettings) => void;
  private tickHandle: NodeJS.Timeout | null = null;

  constructor(
    store: PersistenceStore,
    jwtSecret: string,
    broadcaster: RoomBroadcaster = { onStateChanged: () => {} },
    avatarStore?: AvatarStore
  ) {
    this.store = store;
    this.jwtSecret = jwtSecret;
    this.broadcaster = broadcaster;
    this.avatarStore = avatarStore;
    this.roomEpoch = crypto.randomUUID().slice(0, 12);

    this.restoreFromLatestSnapshot();
  }

  setConnectionsCountProvider(provider: () => number): void {
    this.activeConnectionsCountProvider = provider;
  }

  setSecurityHooks(hooks: {
    getBruteForceLockedCount: () => number;
    clearBruteForceLocks: () => number;
    onSecuritySettingsChanged: (settings: SecuritySettings) => void;
  }): void {
    this.bruteForceLockedCountProvider = hooks.getBruteForceLockedCount;
    this.clearBruteForceLocksProvider = hooks.clearBruteForceLocks;
    this.onSecuritySettingsChangedHook = hooks.onSecuritySettingsChanged;
  }

  getSecuritySettings(): SecuritySettings {
    return mergeWithDefaultSecuritySettings(this.securitySettings);
  }

  getEffectiveModeratorPin(envPin: string): string {
    return this.customModeratorPin ?? envPin;
  }

  configureEntryPin(pin: string, enabled: boolean): void {
    const trimmed = pin.trim();
    if (trimmed.length >= 2 && trimmed.length <= 32) {
      this.entryPin = trimmed;
    }
    this.entryPinEnabled = enabled;
  }

  setRoomActive(active: boolean): void {
    this.roomActive = active;
  }

  isRoomActive(): boolean {
    return this.roomActive;
  }

  initializeMaxConnectionsFromEnv(maxPerIp: number): void {
    const snap = this.store.loadLatestSnapshot();
    if (!snap) {
      this.securitySettings.maxConnectionsPerIp = maxPerIp;
    } else {
      try {
        const parsed = JSON.parse(snap.stateJson) as PersistedRoomSnapshot;
        if (parsed.securitySettings?.maxConnectionsPerIp === undefined) {
          this.securitySettings.maxConnectionsPerIp = maxPerIp;
        }
      } catch {
        this.securitySettings.maxConnectionsPerIp = maxPerIp;
      }
    }
  }

  startTickLoop(intervalMs = 500): void {
    if (this.tickHandle) return;
    this.tickHandle = setInterval(() => {
      this.tick(Date.now());
    }, intervalMs);
  }

  destroy(): void {
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    this.saveSnapshot('shutdown');
  }

  private restoreFromLatestSnapshot(): void {
    const snap = this.store.loadLatestSnapshot();
    if (!snap) return;

    try {
      const parsed = JSON.parse(snap.stateJson) as PersistedRoomSnapshot;
      this.roomEpoch = parsed.roomEpoch || this.roomEpoch;
      this.roomActive = Boolean(parsed.roomActive);
      this.roomPhase = parsed.roomPhase ?? 'lobby';
      this.roomLocked = Boolean(parsed.roomLocked);
      this.waitingRoomEnabled = Boolean(parsed.waitingRoomEnabled);
      this.safeModeEnabled = parsed.safeModeEnabled ?? true;
      this.bestN = parsed.bestN ?? 3;
      this.gameSettings = mergeWithDefaultGameSettings(parsed.gameSettings);
      this.securitySettings = mergeWithDefaultSecuritySettings(parsed.securitySettings);
      this.customModeratorPin =
        typeof parsed.customModeratorPin === 'string' && parsed.customModeratorPin.length >= 4
          ? parsed.customModeratorPin
          : null;
      if (typeof parsed.entryPin === 'string' && parsed.entryPin.trim().length >= 2) {
        this.entryPin = parsed.entryPin.trim();
      }
      if (typeof parsed.entryPinEnabled === 'boolean') {
        this.entryPinEnabled = parsed.entryPinEnabled;
      }
      this.celebrationTriggeredAt = parsed.celebrationTriggeredAt ?? null;
      this.celebrationAutoTriggered = Boolean(parsed.celebrationAutoTriggered);
      if (typeof parsed.tiktokLiveUrl === 'string' && parsed.tiktokLiveUrl.trim().length > 0) {
        this.tiktokLiveUrl = parsed.tiktokLiveUrl.trim();
      }
      this.completedGames = Array.isArray(parsed.completedGames) ? parsed.completedGames : [];
      this.podium = parsed.podium ?? null;
      this.activeGame = parsed.activeGame ?? null;

      this.players.clear();
      for (const p of parsed.players ?? []) {
        this.players.set(p.id, {
          ...p,
          isConnected: false,
        });
      }
    } catch {
      // Bozuk snapshot varsa temiz başla
    }
  }

  saveSnapshot(reason: string, now = Date.now()): void {
    const snapshot: PersistedRoomSnapshot = {
      roomEpoch: this.roomEpoch,
      roomActive: this.roomActive,
      roomPhase: this.roomPhase,
      roomLocked: this.roomLocked,
      waitingRoomEnabled: this.waitingRoomEnabled,
      safeModeEnabled: this.safeModeEnabled,
      bestN: this.bestN,
      gameSettings: this.gameSettings,
      securitySettings: this.securitySettings,
      customModeratorPin: this.customModeratorPin,
      entryPin: this.entryPin,
      entryPinEnabled: this.entryPinEnabled,
      celebrationTriggeredAt: this.celebrationTriggeredAt,
      celebrationAutoTriggered: this.celebrationAutoTriggered,
      tiktokLiveUrl: this.tiktokLiveUrl,
      players: Array.from(this.players.values()).map(({ isConnected: _c, ...rest }) => rest),
      completedGames: this.completedGames,
      podium: this.podium,
      activeGame: this.activeGame,
    };
    this.store.saveSnapshot(JSON.stringify(snapshot), reason, now);
  }

  getPlayer(playerId: string): PlayerRecord | undefined {
    return this.players.get(playerId);
  }

  getTiktokLiveUrl(): string {
    return this.tiktokLiveUrl;
  }

  getPlayerNickname = (playerId: string): string => {
    return this.players.get(playerId)?.nickname ?? 'Oyuncu';
  };

  getChatHistory(): ChatMessagePublic[] {
    return [...this.chatMessages];
  }

  addChatMessage(
    sender: { playerId: string | null; isMod: boolean; modSessionId: string | null },
    rawText: string,
    now = Date.now()
  ): { ok: true; message: ChatMessagePublic } | { ok: false; code: string; message: string } {
    const player = sender.playerId ? this.players.get(sender.playerId) : undefined;
    if (!player && !sender.isMod) {
      return { ok: false, code: 'NOT_JOINED', message: 'Sohbete yazmak için odaya katılmalısınız.' };
    }

    const validation = validateUserContent(rawText, {
      minLength: 1,
      maxLength: 240,
      rejectMarkup: this.securitySettings.rejectHtmlMarkup,
      profanityFilterEnabled: this.securitySettings.profanityFilterEnabled,
      spamLinkFilterEnabled: this.securitySettings.spamLinkFilterEnabled,
      customBlockedWords: this.securitySettings.customBlockedWords,
    });

    if (!validation.ok) {
      return {
        ok: false,
        code: 'CONTENT_BLOCKED',
        message: validation.reasons[0] ?? 'Mesaj yayın kurallarına uygun değil.',
      };
    }

    const msg: ChatMessagePublic = {
      id: `chat-${crypto.randomUUID().slice(0, 10)}`,
      senderId: player ? player.id : `mod:${sender.modSessionId ?? 'ece'}`,
      nickname: player ? player.nickname : 'Ece (Yayıncı)',
      avatarColor: player ? player.avatarColor : '#C91868',
      avatarUrl: player?.avatarUrl,
      isModerator: Boolean(sender.isMod || player?.isModeratorPlayer),
      text: validation.sanitized,
      createdAt: now,
    };

    this.chatMessages.push(msg);
    if (this.chatMessages.length > 80) {
      this.chatMessages.splice(0, this.chatMessages.length - 80);
    }

    return { ok: true, message: msg };
  }

  setPlayerConnected(playerId: string, connected: boolean): void {
    const player = this.players.get(playerId);
    if (!player) return;
    if (player.isTestSeat && !connected) return;
    if (player.isConnected !== connected) {
      player.isConnected = connected;
      this.broadcaster.onStateChanged();
    }
  }

  setPlayerModerator(playerId: string, isMod: boolean): void {
    const player = this.players.get(playerId);
    if (!player) return;
    if (player.isModeratorPlayer !== isMod) {
      player.isModeratorPlayer = isMod;
      this.broadcaster.onStateChanged();
    }
  }

  hasPlayer(playerId: string): boolean {
    return this.players.has(playerId);
  }

  /**
   * Moderatör oturumu açıldığında veya yenilendiğinde moderatörün her zaman
   * aktif bir oyuncu kaydına sahip olmasını sağlar.
   */
  ensureModeratorPlayer(meta: {
    ipHash: string;
    deviceId?: string | null;
    now?: number;
  }): { playerId: string; nickname: string; reconnectToken: string } {
    const now = meta.now ?? Date.now();
    for (const p of this.players.values()) {
      if (p.isModeratorPlayer) {
        p.isConnected = true;
        p.ipHash = meta.ipHash;
        if (meta.deviceId) {
          p.deviceId = meta.deviceId;
        }
        const reconnectToken = signReconnectToken(p.id, this.roomEpoch, this.jwtSecret);
        this.broadcaster.onStateChanged();
        return {
          playerId: p.id,
          nickname: p.nickname,
          reconnectToken,
        };
      }
    }

    const candidates = ['Ece', 'Ece (Mod)', 'Moderatör'];
    let chosenNick = candidates[0]!;
    const isTaken = (nick: string) => {
      const norm = nick.toLocaleLowerCase('tr-TR');
      return Array.from(this.players.values()).some((p) => p.normalizedNickname === norm);
    };

    const freeCandidate = candidates.find((c) => !isTaken(c));
    if (freeCandidate) {
      chosenNick = freeCandidate;
    } else {
      let idx = 2;
      while (isTaken(`Moderatör ${idx}`)) {
        idx += 1;
      }
      chosenNick = `Moderatör ${idx}`;
    }

    const player = this.createPlayerRecord({
      nickname: chosenNick,
      normalizedNickname: chosenNick.toLocaleLowerCase('tr-TR'),
      ipHash: meta.ipHash,
      deviceId: meta.deviceId || `mod-${crypto.randomUUID().slice(0, 8)}`,
      isModeratorPlayer: true,
      now,
    });
    const reconnectToken = signReconnectToken(player.id, this.roomEpoch, this.jwtSecret);
    this.saveSnapshot('mod-player-ensured', now);
    this.broadcaster.onStateChanged();
    return {
      playerId: player.id,
      nickname: player.nickname,
      reconnectToken,
    };
  }

  joinOrReconnectPlayer(
    input: PlayerJoinInput,
    meta: { ipHash: string; isModAuthenticated: boolean; now?: number }
  ): ActionAck & { waitingId?: string } {
    const now = meta.now ?? Date.now();

    // Kalıcı veya geçici ban kontrolü (Yetkili moderatörler kendi odalarından engellenmez)
    if (!meta.isModAuthenticated) {
      const ban = this.store.isBanned(meta.ipHash, input.deviceId, now);
      if (ban) {
        return {
          ok: false,
          code: 'BANNED',
          message: ban.reason || 'Bu odadan uzaklaştırıldığınız için giriş yapamazsınız.',
          expiresAt: ban.expiresAt,
        };
      }
    }

    // 1) Reconnect token varsa önce oturum kurtarmayı dene
    if (input.reconnectToken) {
      const recon = verifyReconnectToken(input.reconnectToken, this.roomEpoch, this.jwtSecret);
      if (recon) {
        const existing = this.players.get(recon.pid);
        if (existing) {
          existing.isConnected = true;
          existing.ipHash = meta.ipHash;
          existing.deviceId = input.deviceId;
          if (meta.isModAuthenticated) {
            existing.isModeratorPlayer = true;
          }
          this.broadcaster.onStateChanged();
          return {
            ok: true,
            playerId: existing.id,
            reconnectToken: input.reconnectToken,
          };
        }
      }
    }

    // 2) Bot koruması (Honeypot + minimum etkileşim süresi) - Moderatör muaf
    if (!meta.isModAuthenticated) {
      const botCheck = verifyJoinBotGuard(
        {
          honeypot: input.honeypot,
          formOpenedAt: input.formOpenedAt,
          isReconnect: false,
        },
        now,
        {
          botGuardEnabled: this.securitySettings.botGuardEnabled,
          minFormFillMs: this.securitySettings.minFormFillMs,
        }
      );
      if (!botCheck.ok) {
        return {
          ok: false,
          code: 'BOT_GUARD',
          message: botCheck.reason ?? 'Doğrulama başarısız.',
        };
      }
    }

    // 2.5) Aktif oyun odası yoksa sıradan kullanıcı giremez (Moderatör her zaman girebilir)
    if (!this.roomActive && !meta.isModAuthenticated) {
      return {
        ok: false,
        code: 'NO_ACTIVE_ROOM',
        message: 'Şu an aktif bir oyun yok. Oyun kurulduğunda PIN ile katılabilirsiniz.',
      };
    }

    // 3) Oda kilidi kontrolü (Moderatör her zaman girebilir)
    if (this.roomLocked && !meta.isModAuthenticated) {
      return {
        ok: false,
        code: 'ROOM_LOCKED',
        message: 'Oda şu anda kilitli. Yeni girişler kapalı.',
      };
    }

    // 3.5) İzleyici Giriş PIN'i kontrolü (Moderatör muaf)
    if (this.entryPinEnabled && this.entryPin.length > 0 && !meta.isModAuthenticated) {
      const submittedPin = (input.entryPin ?? '').trim().toLocaleLowerCase('tr-TR');
      const expectedPin = this.entryPin.trim().toLocaleLowerCase('tr-TR');
      if (!submittedPin || submittedPin !== expectedPin) {
        return {
          ok: false,
          code: 'INVALID_ENTRY_PIN',
          message: 'Giriş PIN kodu hatalı. Yayın sahibinden DM ile aldığınız PIN kodunu girin.',
        };
      }
    }

    // 4) Rumuz validasyonu ve büyük/küçük harf duyarsız benzersizlik
    const nickCheck = validateNickname(input.nickname, {
      allowReservedForMod: meta.isModAuthenticated,
      profanityFilterEnabled: this.securitySettings.profanityFilterEnabled,
      spamLinkFilterEnabled: this.securitySettings.spamLinkFilterEnabled,
      rejectMarkup: this.securitySettings.rejectHtmlMarkup,
      customBlockedWords: this.securitySettings.customBlockedWords,
    });
    if (!nickCheck.ok) {
      return {
        ok: false,
        code: 'INVALID_NICKNAME',
        message: nickCheck.reasons[0] ?? 'Geçersiz rumuz.',
      };
    }

    const sanitizedNick = nickCheck.sanitized;
    const normalizedNick = sanitizedNick.toLocaleLowerCase('tr-TR');

    for (const p of this.players.values()) {
      if (p.normalizedNickname === normalizedNick) {
        if (meta.isModAuthenticated) {
          p.isConnected = true;
          p.ipHash = meta.ipHash;
          p.deviceId = input.deviceId;
          p.isModeratorPlayer = true;
          if (input.avatarId) {
            const resolved = this.avatarStore?.resolveUrl(input.avatarId);
            if (resolved) p.avatarUrl = resolved;
          }
          const reconnectToken = signReconnectToken(p.id, this.roomEpoch, this.jwtSecret);
          this.saveSnapshot('mod-player-rejoined', now);
          this.broadcaster.onStateChanged();
          return {
            ok: true,
            playerId: p.id,
            nickname: p.nickname,
            reconnectToken,
          };
        }
        return {
          ok: false,
          code: 'NICKNAME_TAKEN',
          message: 'Bu rumuz zaten kullanılıyor. Lütfen başka bir rumuz seçin.',
        };
      }
    }

    for (const w of this.waitingQueue.values()) {
      if (w.normalizedNickname === normalizedNick) {
        return {
          ok: false,
          code: 'NICKNAME_TAKEN',
          message: 'Bu rumuz bekleme odasında zaten sırada.',
        };
      }
    }

    const avatarUrl = input.avatarId ? this.avatarStore?.resolveUrl(input.avatarId) : undefined;

    // 5) Bekleme odası açıksa (Moderatör hariç) onay kuyruğuna al
    if (this.waitingRoomEnabled && !meta.isModAuthenticated) {
      const waitingId = `wait-${crypto.randomUUID().slice(0, 10)}`;
      this.waitingQueue.set(waitingId, {
        id: waitingId,
        nickname: sanitizedNick,
        normalizedNickname: normalizedNick,
        avatarUrl,
        ipHash: meta.ipHash,
        deviceId: input.deviceId,
        requestedAt: now,
        isModeratorPlayer: false,
      });
      this.broadcaster.onStateChanged();
      return {
        ok: true,
        waitingApproval: true,
        waitingId,
        message: 'Bekleme odasına alındın. Ece onayladığında oyuna katılacaksın!',
      };
    }

    // 6) Doğrudan odaya al
    const player = this.createPlayerRecord({
      nickname: sanitizedNick,
      normalizedNickname: normalizedNick,
      avatarUrl,
      ipHash: meta.ipHash,
      deviceId: input.deviceId,
      isModeratorPlayer: meta.isModAuthenticated,
      now,
    });
    const reconnectToken = signReconnectToken(player.id, this.roomEpoch, this.jwtSecret);
    this.saveSnapshot('player-joined', now);
    this.broadcaster.onStateChanged();

    return {
      ok: true,
      playerId: player.id,
      nickname: player.nickname,
      reconnectToken,
    };
  }

  reconnectByToken(
    reconnectToken: string,
    deviceId: string,
    ipHash: string,
    isModAuthenticated: boolean
  ): ActionAck {
    if (!this.roomActive && !isModAuthenticated) {
      return { ok: false, code: 'NO_ACTIVE_ROOM', message: 'Şu an aktif bir oyun yok.' };
    }
    if (!isModAuthenticated) {
      const ban = this.store.isBanned(ipHash, deviceId);
      if (ban) {
        return {
          ok: false,
          code: 'BANNED',
          message: ban.reason || 'Odaya erişiminiz engellenmiştir.',
          expiresAt: ban.expiresAt,
        };
      }
    }

    const payload = verifyReconnectToken(reconnectToken, this.roomEpoch, this.jwtSecret);
    if (!payload) {
      return { ok: false, code: 'INVALID_TOKEN', message: 'Oturum süresi dolmuş, lütfen tekrar katılın.' };
    }

    const player = this.players.get(payload.pid);
    if (!player) {
      return { ok: false, code: 'NOT_FOUND', message: 'Oyuncu kaydı bulunamadı.' };
    }

    player.isConnected = true;
    player.ipHash = ipHash;
    player.deviceId = deviceId;
    if (isModAuthenticated) {
      player.isModeratorPlayer = true;
    }
    this.broadcaster.onStateChanged();

    return {
      ok: true,
      playerId: player.id,
      nickname: player.nickname,
      reconnectToken,
    };
  }

  peekReconnectSession(
    reconnectToken: string,
    deviceId: string,
    ipHash: string,
    isModAuthenticated = false
  ): ActionAck {
    if (!this.roomActive && !isModAuthenticated) {
      return { ok: false, code: 'NO_ACTIVE_ROOM' };
    }
    if (!isModAuthenticated) {
      const ban = this.store.isBanned(ipHash, deviceId);
      if (ban) {
        return {
          ok: false,
          code: 'BANNED',
          message: ban.reason || 'Odaya erişiminiz engellenmiştir.',
          expiresAt: ban.expiresAt,
        };
      }
    }

    const payload = verifyReconnectToken(reconnectToken, this.roomEpoch, this.jwtSecret);
    if (!payload) {
      return { ok: false, code: 'INVALID_TOKEN' };
    }

    const player = this.players.get(payload.pid);
    if (!player) {
      return { ok: false, code: 'NOT_FOUND' };
    }

    return {
      ok: true,
      playerId: player.id,
      nickname: player.nickname,
    };
  }

  leavePlayer(playerId: string): ActionAck {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: true };
    }

    const hasCompletedRecord = this.completedGames.some((g) =>
      g.results.some((r) => r.playerId === playerId)
    );
    const hasCurrentActivity =
      this.roomPhase === 'in-game' ||
      player.participatedCurrentGame ||
      player.currentGameScore > 0;

    if (!hasCompletedRecord && !hasCurrentActivity) {
      this.players.delete(playerId);
      this.saveSnapshot('player-left');
    } else {
      player.isConnected = false;
    }

    this.broadcaster.onStateChanged();
    return { ok: true };
  }

  updatePlayerAvatar(playerId: string, avatarId: string | null): ActionAck {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'NOT_FOUND', message: 'Oyuncu bulunamadı.' };
    }
    if (avatarId === null) {
      player.avatarUrl = undefined;
    } else {
      const resolved = this.avatarStore?.resolveUrl(avatarId);
      if (!resolved) {
        return {
          ok: false,
          code: 'NOT_FOUND',
          message: 'Yüklenen fotoğraf bulunamadı, lütfen tekrar yükleyin.',
        };
      }
      player.avatarUrl = resolved;
    }
    this.saveSnapshot('player-avatar-updated', Date.now());
    this.broadcaster.onStateChanged();
    return { ok: true };
  }

  returnFromAfk(playerId: string): ActionAck {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'NOT_FOUND', message: 'Oyuncu bulunamadı.' };
    }
    player.isAfk = false;
    player.consecutiveMissedRounds = 0;
    this.broadcaster.onStateChanged();
    return { ok: true };
  }

  private createPlayerRecord(input: {
    nickname: string;
    normalizedNickname: string;
    avatarUrl?: string;
    ipHash: string;
    deviceId: string;
    isModeratorPlayer: boolean;
    now: number;
  }): PlayerRecord {
    const id = `pl-${crypto.randomUUID().slice(0, 10)}`;
    const color = AVATAR_PALETTE[this.players.size % AVATAR_PALETTE.length]!;
    const player: PlayerRecord = {
      id,
      nickname: input.nickname,
      normalizedNickname: input.normalizedNickname,
      avatarColor: color,
      avatarUrl: input.avatarUrl,
      ipHash: input.ipHash,
      deviceId: input.deviceId,
      isConnected: true,
      isAfk: false,
      consecutiveMissedRounds: 0,
      isModeratorPlayer: input.isModeratorPlayer,
      currentGameScore: 0,
      participatedCurrentGame: false,
      joinedAt: input.now,
    };
    this.players.set(id, player);
    return player;
  }

  private buildGameContext(now = Date.now()): GameRuntimeContext {
    const activePlayers = Array.from(this.players.values())
      .filter((p) => !p.isAfk && p.isConnected)
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        joinedAt: p.joinedAt,
      }));

    // Test ortamında veya herkes geçici kopmuşsa odadaki AFK olmayan oyuncuları da dahil et
    const fallbackActive =
      activePlayers.length > 0
        ? activePlayers
        : Array.from(this.players.values())
            .filter((p) => !p.isAfk)
            .map((p) => ({
              id: p.id,
              nickname: p.nickname,
              joinedAt: p.joinedAt,
            }));

    return {
      now,
      safeModeEnabled: this.safeModeEnabled,
      activePlayers: fallbackActive,
      getPlayerNickname: this.getPlayerNickname,
      awardPoints: (playerId, delta, markParticipated = true) => {
        const p = this.players.get(playerId);
        if (!p) return;
        p.currentGameScore += delta;
        if (markParticipated) {
          p.participatedCurrentGame = true;
        }
      },
      markPlayerAction: (playerId) => {
        const p = this.players.get(playerId);
        if (!p) return;
        p.consecutiveMissedRounds = 0;
        p.isAfk = false;
        p.participatedCurrentGame = true;
      },
      enqueueModeration: (item) => {
        const id = `mod-${crypto.randomUUID().slice(0, 8)}`;
        this.pendingModeration.push({
          ...item,
          id,
          createdAt: now,
        });
        return id;
      },
      clearModerationForRound: (roundId) => {
        for (let i = this.pendingModeration.length - 1; i >= 0; i--) {
          if (this.pendingModeration[i]!.roundId === roundId) {
            this.pendingModeration.splice(i, 1);
          }
        }
      },
      onRoundFinished: (reason, roundParticipantIds) => {
        const activeSet = new Set(fallbackActive.map((p) => p.id));
        const participantSet = new Set(roundParticipantIds);
        for (const p of this.players.values()) {
          if (!activeSet.has(p.id) || p.isAfk) continue;
          if (participantSet.has(p.id)) {
            p.consecutiveMissedRounds = 0;
          } else {
            p.consecutiveMissedRounds += 1;
            if (p.consecutiveMissedRounds >= 2) {
              p.isAfk = true;
            }
          }
        }
        this.saveSnapshot(reason, now);
      },
      onGameFinished: (participantIds) => {
        this.finalizeCompletedGame(participantIds, now);
      },
      validateText: (raw, opts) =>
        validateUserContent(raw, {
          ...opts,
          rejectMarkup: this.securitySettings.rejectHtmlMarkup,
          profanityFilterEnabled: this.securitySettings.profanityFilterEnabled,
          spamLinkFilterEnabled: this.securitySettings.spamLinkFilterEnabled,
          customBlockedWords: this.securitySettings.customBlockedWords,
        }),
    };
  }

  startGame(
    gameId: GameId,
    options: {
      category?: ManifestArenaCategory;
      settings?: Record<string, unknown>;
      now?: number;
    } = {}
  ): ActionAck {
    if (!this.roomActive) {
      return {
        ok: false,
        code: 'NO_ACTIVE_ROOM',
        message: 'Önce yeni bir oyun odası kurmalısınız.',
      };
    }
    const now = options.now ?? Date.now();
    const meta = GAME_CATALOG[gameId];
    const eligiblePlayers = Array.from(this.players.values()).filter((p) => !p.isAfk);

    if (eligiblePlayers.length < meta.minPlayers) {
      return {
        ok: false,
        code: 'NOT_ENOUGH_PLAYERS',
        message: `${meta.title} oyunu için en az ${meta.minPlayers} aktif oyuncu gerekli.`,
      };
    }

    if (options.settings) {
      const parsed = GameSettingsUpdatePayloadSchema.safeParse({
        gameId,
        settings: options.settings,
      });
      if (parsed.success) {
        this.applyGameSettingsPatch(parsed.data.gameId, parsed.data.settings);
      }
    }
    if (gameId === 'manifest-arena' && options.category) {
      this.gameSettings['manifest-arena'].category = options.category;
    }

    // Her yeni oyun başladığında aktif oyun puan tablosu 0'dan başlar
    for (const p of this.players.values()) {
      p.currentGameScore = 0;
      p.participatedCurrentGame = false;
    }

    this.pendingModeration.length = 0;
    this.panicNotice = null;
    this.podium = null;
    this.lastGamePodium = null;
    this.isPaused = false;
    this.pausedAt = null;

    const ctx = this.buildGameContext(now);
    const initOpts: GameInitOptions = {
      category: options.category,
      settings: { ...this.gameSettings[gameId] },
    };
    const mod = GAME_MODULES[gameId] as GameModule<AnyGameInternalState>;
    this.activeGame = mod.createInitialState(ctx, initOpts);
    this.roomPhase = 'in-game';
    this.botRunner.reset();
    this.runBotTurns(now);

    this.saveSnapshot(`start-game-${gameId}`, now);
    this.broadcaster.onStateChanged();
    return { ok: true };
  }

  private applyGameSettingsPatch<K extends GameId>(
    gameId: K,
    patch: Partial<AllGameSettings[K]>
  ): void {
    const merged = {
      ...this.gameSettings[gameId],
      ...patch,
    } as AllGameSettings[K];

    if (gameId === 'midnight-panic') {
      const mp = merged as AllGameSettings['midnight-panic'];
      mp.minTurnSec = Math.min(mp.minTurnSec, mp.initialTurnSec);
    }

    this.gameSettings[gameId] = merged;

    if (this.activeGame && this.activeGame.gameId === gameId) {
      const mod = GAME_MODULES[gameId] as GameModule<AnyGameInternalState>;
      mod.updateSettings?.(this.activeGame, { ...merged });
    }
  }

  handlePlayerGameAction(
    playerId: string,
    action: GameActionInput,
    now = Date.now()
  ): ActionAck {
    const player = this.players.get(playerId);
    if (!player) {
      return { ok: false, code: 'NOT_JOINED', message: 'Önce odaya katılmalısınız.' };
    }
    if (player.isAfk) {
      return { ok: false, code: 'AFK', message: 'İzleyici modundasınız. Önce "Oyuna Dön"e basın.' };
    }
    if (!this.activeGame || this.roomPhase !== 'in-game') {
      return { ok: false, code: 'NO_ACTIVE_GAME', message: 'Şu anda aktif bir oyun yok.' };
    }
    if (this.isPaused) {
      return { ok: false, code: 'PAUSED', message: 'Oyun moderatör tarafından duraklatıldı.' };
    }

    const ctx = this.buildGameContext(now);
    const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
    const result = mod.handlePlayerAction(ctx, this.activeGame, playerId, action);

    if (!result.accepted) {
      if (result.silent) {
        return { ok: false, code: 'DUPLICATE_OR_STALE', message: 'Bu tur için işleminiz zaten alındı.' };
      }
      return { ok: false, code: 'REJECTED', message: result.message ?? 'İşlem reddedildi.' };
    }

    this.broadcaster.onStateChanged();
    return { ok: true, message: result.message };
  }

  handleModAction(
    action: ModActionInput,
    modSessionId: string,
    now = Date.now(),
    modMeta?: { ipHash?: string; deviceId?: string | null }
  ): ActionAck {
    switch (action.kind) {
      case 'create-room': {
        const requestedPin = action.entryPin?.trim();
        const nextPin =
          requestedPin && requestedPin.length >= 2 && requestedPin.length <= 32
            ? requestedPin
            : String(crypto.randomInt(1000, 10000));
        this.roomActive = true;
        this.entryPin = nextPin;
        this.entryPinEnabled = true;
        this.roomPhase = 'lobby';
        this.roomLocked = false;
        this.isPaused = false;
        this.pausedAt = null;
        this.activeGame = null;
        this.podium = null;
        this.lastGamePodium = null;
        this.panicNotice = null;
        this.completedGames = [];
        this.pendingModeration.length = 0;
        for (const p of this.players.values()) {
          p.currentGameScore = 0;
          p.participatedCurrentGame = false;
        }
        this.store.logAudit(modSessionId, 'create-room', `pin_len=${nextPin.length}`, now);
        this.saveSnapshot('create-room', now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'Parti başlatıldı!' };
      }

      case 'close-room': {
        this.roomActive = false;
        this.roomPhase = 'lobby';
        this.roomLocked = false;
        this.isPaused = false;
        this.pausedAt = null;
        this.activeGame = null;
        this.podium = null;
        this.lastGamePodium = null;
        this.panicNotice = null;
        this.completedGames = [];
        this.waitingQueue.clear();
        this.pendingModeration.length = 0;
        this.chatMessages.length = 0;
        for (const [id, p] of this.players.entries()) {
          if (!p.isModeratorPlayer) {
            this.players.delete(id);
          } else {
            p.currentGameScore = 0;
            p.participatedCurrentGame = false;
          }
        }
        this.roomEpoch = crypto.randomUUID().slice(0, 12);
        this.broadcaster.onRoomClosed?.();
        this.broadcaster.onChatCleared?.();
        this.store.logAudit(modSessionId, 'close-room', 'closed', now);
        this.saveSnapshot('close-room', now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'Oyun odası kapatıldı.' };
      }

      case 'toggle-safe-mode': {
        this.safeModeEnabled = action.enabled;
        this.store.logAudit(modSessionId, 'toggle-safe-mode', String(action.enabled), now);
        this.saveSnapshot('toggle-safe-mode', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'toggle-room-lock': {
        this.roomLocked = action.locked;
        this.store.logAudit(modSessionId, 'toggle-room-lock', String(action.locked), now);
        this.saveSnapshot('toggle-room-lock', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'toggle-waiting-room': {
        this.waitingRoomEnabled = action.enabled;
        this.store.logAudit(modSessionId, 'toggle-waiting-room', String(action.enabled), now);
        this.saveSnapshot('toggle-waiting-room', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'set-best-n': {
        this.bestN = action.bestN;
        this.store.logAudit(modSessionId, 'set-best-n', String(action.bestN), now);
        this.saveSnapshot('set-best-n', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'toggle-pause': {
        if (this.isPaused === action.paused) return { ok: true };
        if (action.paused) {
          this.isPaused = true;
          this.pausedAt = now;
        } else {
          const pausedDuration = this.pausedAt !== null ? Math.max(0, now - this.pausedAt) : 0;
          this.isPaused = false;
          this.pausedAt = null;
          if (this.activeGame && pausedDuration > 0) {
            const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
            mod.adjustTimersForPause?.(this.activeGame, pausedDuration);
          }
        }
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'next-step': {
        if (!this.activeGame || this.roomPhase !== 'in-game') {
          return { ok: false, message: 'Aktif oyun yok.' };
        }
        this.isPaused = false;
        this.pausedAt = null;
        const ctx = this.buildGameContext(now);
        const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
        mod.advanceNextStep(ctx, this.activeGame);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'end-game': {
        if (!this.activeGame) {
          return { ok: false, message: 'Bitirilecek aktif oyun yok.' };
        }
        const participantIds = Array.from(this.players.values())
          .filter((p) => p.participatedCurrentGame || p.currentGameScore > 0)
          .map((p) => p.id);
        this.finalizeCompletedGame(participantIds, now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'back-to-lobby': {
        this.activeGame = null;
        this.podium = null;
        this.lastGamePodium = null;
        this.pendingModeration.length = 0;
        this.panicNotice = null;
        this.isPaused = false;
        this.pausedAt = null;
        this.roomPhase = 'lobby';
        this.saveSnapshot('back-to-lobby', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'show-final-podium': {
        if (!this.roomActive) {
          return { ok: false, message: 'Önce partiyi başlatmalısın.' };
        }
        if (this.roomPhase === 'in-game' && this.activeGame) {
          return { ok: false, message: 'Önce aktif oyunu bitirmelisin.' };
        }
        if (this.roomPhase !== 'podium') {
          this.lastGamePodium = null;
        }
        const overallLeaderboard = this.buildOverallLeaderboard();
        this.activeGame = null;
        this.pendingModeration.length = 0;
        this.panicNotice = null;
        this.isPaused = false;
        this.pausedAt = null;
        this.podium = {
          mode: 'final',
          canToggleGameView: Boolean(this.lastGamePodium),
          gameId: 'overall',
          gameTitle: 'Nihai Genel Sıralama',
          finishedAt: this.lastGamePodium?.finishedAt ?? now,
          top3: overallLeaderboard.slice(0, 3),
          rankings: overallLeaderboard,
          f1PointsAwarded: [],
        };
        this.roomPhase = 'podium';
        this.store.logAudit(
          modSessionId,
          'show-final-podium',
          `players=${overallLeaderboard.length}`,
          now
        );
        this.saveSnapshot('show-final-podium', now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'Nihai sıralama herkese gösteriliyor!' };
      }

      case 'set-podium-view': {
        if (!this.roomActive) {
          return { ok: false, message: 'Önce partiyi başlatmalısın.' };
        }
        if (this.roomPhase !== 'podium') {
          return { ok: false, message: 'Sadece sıralama ekranında görünüm değiştirilebilir.' };
        }
        if (action.view === 'game') {
          if (!this.lastGamePodium) {
            return { ok: false, message: 'Gösterilecek oyun sıralaması bulunamadı.' };
          }
          this.podium = {
            ...this.lastGamePodium,
            canToggleGameView: true,
          };
          this.store.logAudit(modSessionId, 'set-podium-view', 'view=game', now);
          this.saveSnapshot('set-podium-view-game', now);
          this.broadcaster.onStateChanged();
          return { ok: true, message: 'Bu oyunun sıralaması izleyenlere gösteriliyor.' };
        }
        const overallLeaderboard = this.buildOverallLeaderboard();
        this.podium = {
          mode: 'final',
          canToggleGameView: Boolean(this.lastGamePodium),
          gameId: 'overall',
          gameTitle: 'Genel Sıralama',
          finishedAt: this.lastGamePodium?.finishedAt ?? now,
          top3: overallLeaderboard.slice(0, 3),
          rankings: overallLeaderboard,
          f1PointsAwarded: [],
        };
        this.store.logAudit(modSessionId, 'set-podium-view', 'view=overall', now);
        this.saveSnapshot('set-podium-view-overall', now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'Genel sıralama izleyenlere gösteriliyor.' };
      }

      case 'panic-clear': {
        // ACİL PANİK BUTONU: tüm kullanıcı metinlerini anında temizle ve güvenli ekrana çek
        if (this.activeGame) {
          const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
          mod.wipeUserTexts(this.activeGame);
        }
        this.activeGame = null;
        this.podium = null;
        this.lastGamePodium = null;
        this.pendingModeration.length = 0;
        this.chatMessages.length = 0;
        this.isPaused = false;
        this.pausedAt = null;
        this.roomPhase = 'safe-waiting';
        this.panicNotice = 'Yeni Yıl Bekleme Ekranı aktif — Bir sonraki tur birazdan başlıyor ✨';
        this.store.logAudit(modSessionId, 'panic-clear', 'Emergency screen clear triggered', now);
        this.saveSnapshot('panic-clear', now);
        this.broadcaster.onChatCleared?.();
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'test-celebration': {
        this.celebrationTriggeredAt = now;
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'clear-celebration': {
        this.celebrationTriggeredAt = null;
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'moderate-item': {
        const idx = this.pendingModeration.findIndex((i) => i.id === action.itemId);
        if (idx === -1) {
          return { ok: false, message: 'Ön-onay öğesi bulunamadı veya zaman aşımına uğradı.' };
        }
        const [item] = this.pendingModeration.splice(idx, 1);
        if (item && this.activeGame && this.activeGame.gameId === item.gameId) {
          const ctx = this.buildGameContext(now);
          const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
          mod.onModerateItem?.(ctx, this.activeGame, item, action.decision);
        }
        this.store.logAudit(
          modSessionId,
          `moderate-${action.decision}`,
          `${item?.nickname ?? ''}: ${item?.text ?? ''}`,
          now
        );
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'waiting-decision': {
        const waiting = this.waitingQueue.get(action.waitingId);
        if (!waiting) {
          return { ok: false, message: 'Bekleme kaydı bulunamadı.' };
        }
        this.waitingQueue.delete(action.waitingId);

        if (action.decision === 'accept') {
          const player = this.createPlayerRecord({
            nickname: waiting.nickname,
            normalizedNickname: waiting.normalizedNickname,
            avatarUrl: waiting.avatarUrl,
            ipHash: waiting.ipHash,
            deviceId: waiting.deviceId,
            isModeratorPlayer: waiting.isModeratorPlayer,
            now,
          });
          const reconnectToken = signReconnectToken(player.id, this.roomEpoch, this.jwtSecret);
          this.broadcaster.onPlayerAdmitted?.(waiting.id, {
            playerId: player.id,
            reconnectToken,
          });
          this.saveSnapshot('waiting-accepted', now);
        }
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'remove-player': {
        const player = this.players.get(action.playerId);
        if (!player) {
          return { ok: false, message: 'Oyuncu bulunamadı.' };
        }
        if (player.isModeratorPlayer) {
          return { ok: false, message: 'Yönetici hesabı odadan silinemez.' };
        }

        for (let i = this.pendingModeration.length - 1; i >= 0; i--) {
          if (this.pendingModeration[i]!.playerId === player.id) {
            this.pendingModeration.splice(i, 1);
          }
        }
        this.players.delete(player.id);

        this.store.logAudit(
          modSessionId,
          'remove-player',
          `${player.nickname} (${player.id}) engellenmeden odadan çıkarıldı`,
          now
        );
        this.broadcaster.onPlayerRemoved?.(player.id);
        this.saveSnapshot('remove-player', now);
        this.broadcaster.onStateChanged();
        return {
          ok: true,
          message: `${player.nickname} odadan çıkarıldı.`,
        };
      }

      case 'kick-ban-player': {
        const player = this.players.get(action.playerId);
        if (!player) {
          return { ok: false, message: 'Oyuncu bulunamadı.' };
        }
        if (player.isModeratorPlayer) {
          return { ok: false, message: 'Moderatör hesabı engellenemez.' };
        }

        let scope: BanScope = action.scope ?? this.securitySettings.defaultBanScope;
        let downgradedForSelfProtection = false;

        // Kendi IP adresini engelleme koruması (aynı ağ veya localhost testinde kendini kilitlemeyi önler)
        if (
          scope === 'ip-and-device' &&
          modMeta?.ipHash &&
          player.ipHash === modMeta.ipHash
        ) {
          scope = 'device';
          downgradedForSelfProtection = true;
        }

        const durationMinutes =
          action.durationMinutes !== undefined ? action.durationMinutes : null;
        const expiresAt =
          durationMinutes && durationMinutes > 0
            ? now + durationMinutes * 60_000
            : null;

        const reason = action.reason?.trim() || 'Moderatör tarafından odadan uzaklaştırıldı.';
        this.store.addBan({
          ipHash: player.ipHash,
          deviceId: player.deviceId,
          nickname: player.nickname,
          reason,
          scope,
          bannedBy: modSessionId,
          expiresAt,
        });
        this.store.logAudit(
          modSessionId,
          'kick-ban',
          `${player.nickname} (${player.id}) [${scope}${durationMinutes ? `, ${durationMinutes}dk` : ', kalıcı'}]`,
          now
        );

        // Oyuncunun bekleyen ön-onay içeriklerini temizle
        for (let i = this.pendingModeration.length - 1; i >= 0; i--) {
          if (this.pendingModeration[i]!.playerId === player.id) {
            this.pendingModeration.splice(i, 1);
          }
        }
        this.players.delete(player.id);

        this.broadcaster.onPlayerBanned?.(
          player.id,
          player.ipHash,
          player.deviceId,
          scope,
          reason,
          expiresAt
        );
        this.saveSnapshot('kick-ban-player', now);
        this.broadcaster.onStateChanged();
        return {
          ok: true,
          message: downgradedForSelfProtection
            ? `${player.nickname} engellendi. Kendi IP adresiniz korunmak için yalnızca cihaz engeli uygulandı.`
            : `${player.nickname} odadan engellendi.`,
        };
      }

      case 'unban-record': {
        const removed = this.store.removeBan(action.banId);
        if (!removed) {
          return { ok: false, message: 'Engel kaydı bulunamadı veya zaten kaldırılmış.' };
        }
        this.store.logAudit(modSessionId, 'unban', `banId=${action.banId}`, now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'Engel kaldırıldı.' };
      }

      case 'clear-all-bans': {
        const removedCount = this.store.clearAllBans();
        this.store.logAudit(modSessionId, 'clear-all-bans', `count=${removedCount}`, now);
        this.broadcaster.onStateChanged();
        return {
          ok: true,
          message:
            removedCount > 0
              ? `${removedCount} engel kaydı temizlendi.`
              : 'Temizlenecek aktif engel yok.',
        };
      }

      case 'clear-brute-force-locks': {
        const cleared = this.clearBruteForceLocksProvider();
        this.store.logAudit(modSessionId, 'clear-brute-force-locks', `count=${cleared}`, now);
        this.broadcaster.onStateChanged();
        return {
          ok: true,
          message:
            cleared > 0
              ? `${cleared} PIN kilidi kaldırıldı.`
              : 'Kilitli IP adresi bulunmuyor.',
        };
      }

      case 'update-security-settings': {
        const patch = { ...action.settings };
        if (patch.customBlockedWords) {
          const unique = new Set<string>();
          for (const w of patch.customBlockedWords) {
            const cleaned = w.trim().slice(0, 40);
            if (cleaned.length > 0) unique.add(cleaned);
          }
          patch.customBlockedWords = Array.from(unique);
        }
        this.securitySettings = mergeWithDefaultSecuritySettings({
          ...this.securitySettings,
          ...patch,
        });
        this.onSecuritySettingsChangedHook?.(this.getSecuritySettings());
        this.store.logAudit(
          modSessionId,
          'update-security-settings',
          JSON.stringify(patch),
          now
        );
        this.saveSnapshot('update-security-settings', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'reset-security-settings': {
        this.securitySettings = cloneDefaultSecuritySettings();
        this.onSecuritySettingsChangedHook?.(this.getSecuritySettings());
        this.store.logAudit(modSessionId, 'reset-security-settings', 'defaults restored', now);
        this.saveSnapshot('reset-security-settings', now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'Güvenlik ayarları varsayılana sıfırlandı.' };
      }

      case 'change-moderator-pin': {
        const trimmed = action.newPin.trim();
        if (trimmed.length < 4) {
          return { ok: false, message: 'PIN en az 4 karakter olmalıdır.' };
        }
        this.customModeratorPin = trimmed;
        this.store.logAudit(modSessionId, 'change-moderator-pin', `length=${trimmed.length}`, now);
        this.saveSnapshot('change-moderator-pin', now);
        return { ok: true, message: 'Moderatör giriş PIN kodu güncellendi.' };
      }

      case 'set-entry-pin': {
        if (action.entryPin !== undefined) {
          const trimmed = action.entryPin.trim();
          if (trimmed.length < 2 || trimmed.length > 32) {
            return { ok: false, message: 'Giriş PIN kodu 2 ile 32 karakter arasında olmalıdır.' };
          }
          this.entryPin = trimmed;
          this.entryPinEnabled = action.enabled ?? true;
        } else if (action.enabled !== undefined) {
          if (action.enabled && this.entryPin.trim().length < 2) {
            return { ok: false, message: 'Önce geçerli bir giriş PIN kodu oluşturun.' };
          }
          this.entryPinEnabled = action.enabled;
        } else {
          return { ok: false, message: 'Güncellenecek PIN bilgisi gönderilmedi.' };
        }

        this.store.logAudit(
          modSessionId,
          'set-entry-pin',
          `enabled=${this.entryPinEnabled},length=${this.entryPin.length}`,
          now
        );
        this.saveSnapshot('set-entry-pin', now);
        this.broadcaster.onStateChanged();
        return {
          ok: true,
          message:
            action.entryPin !== undefined
              ? 'İzleyici giriş PIN kodu güncellendi.'
              : this.entryPinEnabled
                ? 'Giriş PIN zorunluluğu açıldı.'
                : 'Giriş PIN zorunluluğu kapatıldı.',
        };
      }

      case 'common-mind:merge-groups':
      case 'common-mind:finalize':
      case 'midnight-panic:reject-word': {
        if (!this.activeGame || this.roomPhase !== 'in-game') {
          return { ok: false, message: 'Aktif bir oyun yok.' };
        }
        const ctx = this.buildGameContext(now);
        const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
        const res = mod.handleModAction(ctx, this.activeGame, action);
        if (!res.accepted) {
          return { ok: false, message: res.message ?? 'İşlem başarısız.' };
        }
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'update-game-settings': {
        this.applyGameSettingsPatch(action.payload.gameId, action.payload.settings);
        this.store.logAudit(
          modSessionId,
          'update-game-settings',
          `${action.payload.gameId}: ${JSON.stringify(action.payload.settings)}`,
          now
        );
        this.saveSnapshot('update-game-settings', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'reset-game-settings': {
        this.applyGameSettingsPatch(action.gameId, DEFAULT_GAME_SETTINGS[action.gameId]);
        this.store.logAudit(modSessionId, 'reset-game-settings', action.gameId, now);
        this.saveSnapshot('reset-game-settings', now);
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'adjust-timer': {
        if (!this.activeGame || this.roomPhase !== 'in-game') {
          return { ok: false, message: 'Aktif bir oyun yok.' };
        }
        const refNow = this.isPaused && this.pausedAt !== null ? this.pausedAt : now;
        const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
        const changed =
          mod.adjustActiveTimer?.(this.activeGame, refNow, {
            deltaSec: action.deltaSec,
            makeManual: action.makeManual,
          }) ?? false;
        if (!changed) {
          return { ok: false, message: 'Bu aşamada süre değiştirilemez.' };
        }
        this.broadcaster.onStateChanged();
        return { ok: true };
      }

      case 'clear-chat': {
        this.chatMessages.length = 0;
        this.store.logAudit(modSessionId, 'clear-chat', 'Sohbet geçmişi temizlendi', now);
        this.broadcaster.onChatCleared?.();
        return { ok: true, message: 'Sohbet temizlendi.' };
      }

      case 'delete-chat-message': {
        const idx = this.chatMessages.findIndex((m) => m.id === action.messageId);
        if (idx === -1) {
          return { ok: false, message: 'Mesaj bulunamadı.' };
        }
        this.chatMessages.splice(idx, 1);
        this.broadcaster.onChatDeleted?.(action.messageId);
        return { ok: true };
      }

      case 'set-tiktok-live-url': {
        const raw = action.url.trim();
        let normalized: string | null = null;
        if (raw.length === 0) {
          normalized = DEFAULT_TIKTOK_LIVE_URL;
        } else {
          const handleMatch = raw.match(/^@?([a-zA-Z0-9._]{2,32})$/);
          if (handleMatch) {
            normalized = `https://www.tiktok.com/@${handleMatch[1]}/live`;
          } else {
            try {
              const parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
              if (
                parsed.hostname === 'tiktok.com' ||
                parsed.hostname.endsWith('.tiktok.com')
              ) {
                const pathMatch = parsed.pathname.match(/^\/@([a-zA-Z0-9._]{2,32})/);
                if (pathMatch) {
                  normalized = `https://www.tiktok.com/@${pathMatch[1]}/live`;
                }
              }
            } catch {
              normalized = null;
            }
          }
        }
        if (!normalized) {
          return {
            ok: false,
            message: 'Geçerli bir TikTok yayın linki veya @kullanıcıadı girin.',
          };
        }
        this.tiktokLiveUrl = normalized;
        this.store.logAudit(modSessionId, 'set-tiktok-live-url', normalized, now);
        this.saveSnapshot('set-tiktok-live-url', now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: 'TikTok yayın linki güncellendi.' };
      }

      case 'add-bots': {
        const added = this.addBots(action.count, now);
        if (added === 0) {
          return { ok: false, message: 'Maksimum bot sayısına (12) ulaşıldı.' };
        }
        this.store.logAudit(modSessionId, 'add-bots', `added=${added}`, now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: `${added} test botu odaya eklendi.` };
      }

      case 'clear-bots': {
        const removed = this.clearBots();
        this.store.logAudit(modSessionId, 'clear-bots', `removed=${removed}`, now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: `${removed} bot odadan çıkarıldı.` };
      }

      case 'toggle-bot-auto-answer': {
        this.botsAutoAnswer = action.enabled;
        if (this.botsAutoAnswer) {
          this.runBotTurns(now);
        }
        this.broadcaster.onStateChanged();
        return {
          ok: true,
          message: this.botsAutoAnswer
            ? 'Bot otomatik cevaplama açıldı.'
            : 'Bot otomatik cevaplama kapatıldı.',
        };
      }

      case 'add-test-seats': {
        const added = this.addTestSeats(action.count, now);
        if (added === 0) {
          return { ok: false, message: 'Maksimum test koltuğu sayısına (12) ulaşıldı.' };
        }
        this.store.logAudit(modSessionId, 'add-test-seats', `added=${added}`, now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: `${added} botsuz test koltuğu odaya eklendi.` };
      }

      case 'clear-test-seats': {
        const removed = this.clearTestSeats();
        this.store.logAudit(modSessionId, 'clear-test-seats', `removed=${removed}`, now);
        this.broadcaster.onStateChanged();
        return { ok: true, message: `${removed} test koltuğu odadan çıkarıldı.` };
      }

      case 'switch-test-seat': {
        if (!this.canSwitchToTestSeat(action.playerId)) {
          return { ok: false, message: 'Geçiş yapılacak test koltuğu bulunamadı.' };
        }
        const target = this.players.get(action.playerId);
        return {
          ok: true,
          message: `${target?.nickname ?? 'Koltuk'} kontrolüne geçildi.`,
        };
      }
    }
  }

  tick(now = Date.now()): void {
    let changed = false;

    if (!this.celebrationAutoTriggered && now >= COUNTDOWN_TARGET_MS) {
      this.celebrationAutoTriggered = true;
      this.celebrationTriggeredAt = now;
      changed = true;
    }

    if (this.activeGame && this.roomPhase === 'in-game' && !this.isPaused) {
      const ctx = this.buildGameContext(now);
      const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
      const stepped = mod.onTick(ctx, this.activeGame);
      if (stepped) {
        changed = true;
      }
      if (this.runBotTurns(now)) {
        changed = true;
      }
    }

    if (changed) {
      this.broadcaster.onStateChanged();
    }
  }

  private addBots(count: number, now = Date.now()): number {
    const botNames = [
      'Bot Ada',
      'Bot Berk',
      'Bot Can',
      'Bot Deniz',
      'Bot Ece',
      'Bot Fırat',
      'Bot Gizem',
      'Bot Hakan',
      'Bot İrem',
      'Bot Kaan',
      'Bot Lara',
      'Bot Mert',
    ];
    const existingBots = Array.from(this.players.values()).filter((p) => p.isBot).length;
    const availableSlots = Math.max(0, 12 - existingBots);
    const toAdd = Math.min(count, availableSlots);
    let added = 0;

    for (let i = 0; i < toAdd; i += 1) {
      let nickname = botNames[(existingBots + i) % botNames.length] ?? `Bot ${existingBots + i + 1}`;
      let suffix = 2;
      while (
        Array.from(this.players.values()).some(
          (p) => p.normalizedNickname === nickname.toLocaleLowerCase('tr-TR')
        )
      ) {
        nickname = `${botNames[(existingBots + i) % botNames.length] ?? 'Bot'} ${suffix}`;
        suffix += 1;
      }

      const id = `bot-${crypto.randomUUID().slice(0, 8)}`;
      const color = AVATAR_PALETTE[(this.players.size + i) % AVATAR_PALETTE.length] ?? '#FF2E93';
      this.players.set(id, {
        id,
        nickname,
        normalizedNickname: nickname.toLocaleLowerCase('tr-TR'),
        avatarColor: color,
        ipHash: 'bot',
        deviceId: 'bot',
        isConnected: true,
        isAfk: false,
        isBot: true,
        consecutiveMissedRounds: 0,
        isModeratorPlayer: false,
        currentGameScore: 0,
        participatedCurrentGame: false,
        joinedAt: now + i,
      });
      added += 1;
    }

    return added;
  }

  private clearBots(): number {
    let removed = 0;
    for (const [id, player] of this.players.entries()) {
      if (player.isBot) {
        this.players.delete(id);
        removed += 1;
      }
    }
    this.botRunner.reset();
    return removed;
  }

  canSwitchToTestSeat(playerId: string): boolean {
    const player = this.players.get(playerId);
    if (!player) return false;
    return Boolean(player.isTestSeat || player.isModeratorPlayer);
  }

  getFirstTestSeatId(): string | null {
    for (const player of this.players.values()) {
      if (player.isTestSeat) {
        return player.id;
      }
    }
    return null;
  }

  private addTestSeats(count: number, now = Date.now()): number {
    const existingSeats = Array.from(this.players.values()).filter((p) => p.isTestSeat).length;
    const availableSlots = Math.max(0, 12 - existingSeats);
    const toAdd = Math.min(count, availableSlots);
    let added = 0;

    for (let i = 0; i < toAdd; i += 1) {
      let index = existingSeats + i + 1;
      let nickname = `Ben ${index}`;
      while (
        Array.from(this.players.values()).some(
          (p) => p.normalizedNickname === nickname.toLocaleLowerCase('tr-TR')
        )
      ) {
        index += 1;
        nickname = `Ben ${index}`;
      }

      const id = `seat-${crypto.randomUUID().slice(0, 8)}`;
      const color = AVATAR_PALETTE[(this.players.size + i) % AVATAR_PALETTE.length] ?? '#FF2E93';
      this.players.set(id, {
        id,
        nickname,
        normalizedNickname: nickname.toLocaleLowerCase('tr-TR'),
        avatarColor: color,
        ipHash: 'test-seat',
        deviceId: 'test-seat',
        isConnected: true,
        isAfk: false,
        isBot: false,
        isTestSeat: true,
        consecutiveMissedRounds: 0,
        isModeratorPlayer: false,
        currentGameScore: 0,
        participatedCurrentGame: false,
        joinedAt: now + i,
      });
      added += 1;
    }

    return added;
  }

  private clearTestSeats(): number {
    let removed = 0;
    for (const [id, player] of this.players.entries()) {
      if (player.isTestSeat) {
        this.players.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  private runBotTurns(now: number): boolean {
    if (!this.botsAutoAnswer || !this.activeGame || this.roomPhase !== 'in-game' || this.isPaused) {
      return false;
    }

    const bots = Array.from(this.players.values()).filter((p) => p.isBot && !p.isAfk);
    if (bots.length === 0) {
      return false;
    }

    let changed = false;
    const ctx = this.buildGameContext(now);
    const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;

    for (const bot of bots) {
      if (!this.activeGame || this.roomPhase !== 'in-game') break;
      const botView = mod.getPublicState(this.activeGame, bot.id, false);
      const action = this.botRunner.buildAction(bot.id, botView);
      if (!action) continue;

      const res = mod.handlePlayerAction(ctx, this.activeGame, bot.id, action);
      if (res.accepted) {
        changed = true;
      }
    }

    if (this.pendingModeration.length > 0 && this.activeGame) {
      for (let i = this.pendingModeration.length - 1; i >= 0; i -= 1) {
        const item = this.pendingModeration[i];
        if (!item) continue;
        const owner = this.players.get(item.playerId);
        if (owner?.isBot && item.gameId === this.activeGame.gameId) {
          this.pendingModeration.splice(i, 1);
          mod.onModerateItem?.(ctx, this.activeGame, item, 'approve');
          changed = true;
        }
      }
    }

    return changed;
  }

  private finalizeCompletedGame(participantIds: string[], now: number): void {
    if (!this.activeGame) return;

    const gameId = this.activeGame.gameId;
    const gameMeta = GAME_CATALOG[gameId];
    const participantSet = new Set(participantIds);

    const eligible = Array.from(this.players.values()).filter(
      (p) => participantSet.has(p.id) || p.participatedCurrentGame || p.currentGameScore > 0
    );

    const placements = computeGamePlacements(
      eligible.map((p) => ({
        playerId: p.id,
        score: p.currentGameScore,
        joinedAt: p.joinedAt,
      }))
    );

    const completedRecord: CompletedGameRecord = {
      id: `cg-${crypto.randomUUID().slice(0, 8)}`,
      gameId,
      finishedAt: now,
      results: placements,
    };

    if (placements.length > 0) {
      this.completedGames.push(completedRecord);
    }

    const gameLeaderboard = this.buildCurrentGameLeaderboard();
    const gamePodium: PodiumSummary = {
      mode: 'game',
      canToggleGameView: true,
      gameId,
      gameTitle: gameMeta.title,
      finishedAt: now,
      top3: gameLeaderboard.slice(0, 3),
      rankings: gameLeaderboard,
      f1PointsAwarded: placements.map((pl) => ({
        playerId: pl.playerId,
        nickname: this.getPlayerNickname(pl.playerId),
        rank: pl.rank,
        f1Points: pl.f1Points,
      })),
    };
    this.lastGamePodium = gamePodium;
    this.podium = gamePodium;

    this.activeGame = null;
    this.pendingModeration.length = 0;
    this.roomPhase = 'podium';
    this.saveSnapshot(`finish-game-${gameId}`, now);
  }

  private buildCurrentGameLeaderboard(): LeaderboardEntry[] {
    const entries = Array.from(this.players.values()).map((p) => ({
      playerId: p.id,
      nickname: p.nickname,
      avatarColor: p.avatarColor,
      avatarUrl: p.avatarUrl,
      score: p.currentGameScore,
      isConnected: p.isConnected,
      isAfk: p.isAfk,
      isModeratorPlayer: p.isModeratorPlayer,
    }));
    return sortLeaderboardEntries(entries);
  }

  private buildOverallLeaderboard(): LeaderboardEntry[] {
    const entries = Array.from(this.players.values()).map((p) => {
      const summary = computeOverallScoreForPlayer(p.id, this.completedGames, this.bestN);
      return {
        playerId: p.id,
        nickname: p.nickname,
        avatarColor: p.avatarColor,
        avatarUrl: p.avatarUrl,
        score: summary.overallPoints,
        isConnected: p.isConnected,
        isAfk: p.isAfk,
        isModeratorPlayer: p.isModeratorPlayer,
        gamesPlayedCount: summary.gamesPlayedCount,
        bestGamePoints: summary.bestGamePoints,
      };
    });
    return sortLeaderboardEntries(entries);
  }

  getPublicStateForViewer(viewer: {
    playerId: string | null;
    waitingId: string | null;
    isMod: boolean;
    now?: number;
  }): RoomPublicState {
    const now = viewer.now ?? Date.now();
    const playersPublic: PlayerPublic[] = Array.from(this.players.values())
      .map((p) => {
        const overall = computeOverallScoreForPlayer(p.id, this.completedGames, this.bestN);
        return {
          id: p.id,
          nickname: p.nickname,
          avatarColor: p.avatarColor,
          avatarUrl: p.avatarUrl,
          isConnected: p.isConnected,
          isAfk: p.isAfk,
          isBot: p.isBot,
          isTestSeat: p.isTestSeat,
          isModeratorPlayer: viewer.isMod ? p.isModeratorPlayer : false,
          currentGameScore: p.currentGameScore,
          overallPoints: overall.overallPoints,
          gamesPlayedCount: overall.gamesPlayedCount,
          bestGamePoints: overall.bestGamePoints,
          joinedAt: p.joinedAt,
        };
      })
      .sort((a, b) => a.nickname.localeCompare(b.nickname, 'tr'));

    let activeGamePublic: GamePublicState | null = null;
    if (this.activeGame) {
      const mod = GAME_MODULES[this.activeGame.gameId] as GameModule<AnyGameInternalState>;
      const rawGameState = mod.getPublicState(this.activeGame, viewer.playerId, viewer.isMod);
      const activeIds = Array.from(this.players.values())
        .filter((p) => !p.isAfk)
        .map((p) => p.id);

      if (rawGameState.gameId === 'manifest-quiz') {
        activeGamePublic = enrichManifestQuizNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'who-manifested') {
        activeGamePublic = enrichWhoManifestedCandidates(
          rawGameState,
          this.getPlayerNickname,
          activeIds
        );
      } else if (rawGameState.gameId === 'common-mind') {
        activeGamePublic = enrichCommonMindNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'emoji-cipher') {
        activeGamePublic = enrichEmojiCipherNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'who-among-us') {
        activeGamePublic = enrichWhoAmongUsNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'midnight-panic') {
        activeGamePublic = enrichMidnightPanicNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'silent-agent') {
        activeGamePublic = {
          ...rawGameState,
          cards: rawGameState.cards.map((c) => ({
            ...c,
            nickname: this.getPlayerNickname(c.playerId),
          })),
        };
      } else if (rawGameState.gameId === 'share-or-steal') {
        activeGamePublic = enrichShareOrStealNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'cursed-gifts') {
        activeGamePublic = enrichCursedGiftsNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'blind-ranking') {
        activeGamePublic = enrichBlindRankingNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'closest-shot') {
        activeGamePublic = enrichClosestShotNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'wavelength') {
        activeGamePublic = enrichWavelengthNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'catch-lyrics') {
        activeGamePublic = enrichCatchLyricsNicknames(rawGameState, this.getPlayerNickname);
      } else if (rawGameState.gameId === 'pixel-draw') {
        activeGamePublic = enrichPixelDrawNicknames(rawGameState, this.getPlayerNickname);
      } else {
        activeGamePublic = rawGameState;
      }
    }

    const mePlayer = viewer.playerId ? this.players.get(viewer.playerId) : undefined;
    const meWaiting = viewer.waitingId ? this.waitingQueue.get(viewer.waitingId) : undefined;

    const maskEntryMod = (entry: LeaderboardEntry): LeaderboardEntry =>
      viewer.isMod ? entry : { ...entry, isModeratorPlayer: false };

    const currentGameLeaderboard = this.buildCurrentGameLeaderboard().map(maskEntryMod);
    const overallLeaderboard = this.buildOverallLeaderboard().map(maskEntryMod);
    const podiumPublic = this.podium
      ? {
          ...this.podium,
          top3: this.podium.top3.map(maskEntryMod),
          rankings: this.podium.rankings?.map(maskEntryMod),
        }
      : null;

    const state: RoomPublicState = {
      serverTime: now,
      countdownTargetIso: COUNTDOWN_TARGET_ISO,
      countdownTargetMs: COUNTDOWN_TARGET_MS,
      celebrationTriggeredAt: this.celebrationTriggeredAt,
      tiktokLiveUrl: this.tiktokLiveUrl,
      roomActive: this.roomActive,
      roomPhase: this.roomPhase,
      roomLocked: this.roomLocked,
      entryPinRequired: this.entryPinEnabled && this.entryPin.length > 0,
      waitingRoomEnabled: this.waitingRoomEnabled,
      safeModeEnabled: this.safeModeEnabled,
      isPaused: this.isPaused,
      bestN: this.bestN,
      panicNotice: this.panicNotice,
      gameSettings: mergeWithDefaultGameSettings(this.gameSettings),
      activeGame: activeGamePublic,
      players: playersPublic,
      currentGameLeaderboard,
      overallLeaderboard,
      podium: podiumPublic,
      me: mePlayer
        ? {
            playerId: mePlayer.id,
            nickname: mePlayer.nickname,
            avatarUrl: mePlayer.avatarUrl,
            isAfk: mePlayer.isAfk,
            isWaitingApproval: false,
            isModeratorPlayer: viewer.isMod ? mePlayer.isModeratorPlayer : false,
          }
        : meWaiting
          ? {
              playerId: meWaiting.id,
              nickname: meWaiting.nickname,
              avatarUrl: meWaiting.avatarUrl,
              isAfk: false,
              isWaitingApproval: true,
              isModeratorPlayer: false,
            }
          : null,
    };

    if (viewer.isMod) {
      const waitingEntries: WaitingRoomEntry[] = Array.from(this.waitingQueue.values()).map(
        (w) => ({
          id: w.id,
          nickname: w.nickname,
          requestedAt: w.requestedAt,
        })
      );
      const activeBans: BanRecordPublic[] = this.store.listBans(now).map((b) => ({
        id: b.id,
        nickname: b.nickname,
        reason: b.reason,
        scope: b.scope,
        createdAt: b.createdAt,
        expiresAt: b.expiresAt,
        bannedBy: b.bannedBy,
        hasDeviceId: Boolean(b.deviceId),
        ipHint: b.ipHash.slice(0, 8),
      }));
      state.mod = {
        authenticated: true,
        entryPin: this.entryPin,
        entryPinEnabled: this.entryPinEnabled,
        pendingQueue: [...this.pendingModeration],
        waitingQueue: waitingEntries,
        bannedCount: activeBans.length,
        activeBans,
        bruteForceLockedCount: this.bruteForceLockedCountProvider(),
        auditLogs: this.store.getRecentAuditLogs(20),
        securitySettings: this.getSecuritySettings(),
        activeConnectionsCount: this.activeConnectionsCountProvider(),
        botCount: Array.from(this.players.values()).filter((p) => p.isBot).length,
        botsAutoAnswer: this.botsAutoAnswer,
        testSeatCount: Array.from(this.players.values()).filter((p) => p.isTestSeat).length,
      };
    }

    return state;
  }
}
