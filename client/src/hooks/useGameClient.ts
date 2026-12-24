import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { soundEngine } from '../lib/soundEngine.js';
import {
  clearCachedAvatar,
  ensureCachedAvatarUploaded,
  readCachedAvatar,
} from '../lib/avatarUpload.js';
import {
  mergeWithDefaultGameSettings,
  mergeWithDefaultSecuritySettings,
  type ActionAck,
  type ChatMessagePublic,
  type GameActionInput,
  type GameId,
  type GamePublicState,
  type ModActionInput,
  type RateLimitWarningPayload,
  type RoomPublicState,
} from '@yilbasi/shared';

const STORAGE_DEVICE_ID = 'yilbasi2027_device_id';
const STORAGE_RECONNECT_TOKEN = 'yilbasi2027_reconnect_token';
const STORAGE_SAVED_PROFILE = 'yilbasi2027_saved_profile';
const STORAGE_MOD_TOKEN = 'yilbasi2027_mod_token';
const STORAGE_STAGE_CACHE = 'yilbasi2027_stage_cache_v2';

export interface SavedPlayerProfile {
  nickname: string;
}

function readSavedProfile(): SavedPlayerProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedPlayerProfile> | null;
    if (!parsed || typeof parsed.nickname !== 'string' || parsed.nickname.trim().length < 2) {
      return null;
    }
    return { nickname: parsed.nickname.trim() };
  } catch {
    return null;
  }
}

function writeSavedProfile(profile: SavedPlayerProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(STORAGE_SAVED_PROFILE);
    } else {
      localStorage.setItem(STORAGE_SAVED_PROFILE, JSON.stringify({ nickname: profile.nickname }));
    }
  } catch {
    // Storage devre dışıysa sessizce devam et
  }
}

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_DEVICE_ID);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
    localStorage.setItem(STORAGE_DEVICE_ID, generated);
    return generated;
  } catch {
    return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

function readStoredString(storage: 'local' | 'session', key: string): string | null {
  try {
    return (storage === 'local' ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeStoredString(storage: 'local' | 'session', key: string, value: string | null): void {
  try {
    const target = storage === 'local' ? localStorage : sessionStorage;
    if (value === null) {
      target.removeItem(key);
    } else {
      target.setItem(key, value);
    }
  } catch {
    // Storage devre dışıysa sessizce devam et
  }
}

function normalizeActiveGame(game: GamePublicState | null | undefined): GamePublicState | null {
  if (!game) return null;
  return {
    ...game,
    endsAt: game.endsAt ?? null,
  };
}

function normalizeRoomState(state: RoomPublicState): RoomPublicState {
  return {
    ...state,
    gameSettings: mergeWithDefaultGameSettings(state.gameSettings),
    players: Array.isArray(state.players) ? state.players : [],
    currentGameLeaderboard: Array.isArray(state.currentGameLeaderboard)
      ? state.currentGameLeaderboard
      : [],
    overallLeaderboard: Array.isArray(state.overallLeaderboard)
      ? state.overallLeaderboard
      : [],
    activeGame: normalizeActiveGame(state.activeGame),
    mod: state.mod
      ? {
          ...state.mod,
          waitingQueue: Array.isArray(state.mod.waitingQueue) ? state.mod.waitingQueue : [],
          pendingQueue: Array.isArray(state.mod.pendingQueue) ? state.mod.pendingQueue : [],
          activeBans: Array.isArray(state.mod.activeBans) ? state.mod.activeBans : [],
          auditLogs: Array.isArray(state.mod.auditLogs) ? state.mod.auditLogs : [],
          bruteForceLockedCount: state.mod.bruteForceLockedCount ?? 0,
          securitySettings: mergeWithDefaultSecuritySettings(state.mod.securitySettings),
        }
      : undefined,
  };
}

function readCachedStage(): RoomPublicState | null {
  try {
    const hasRecon = Boolean(readStoredString('local', STORAGE_RECONNECT_TOKEN));
    const hasMod = Boolean(readStoredString('session', STORAGE_MOD_TOKEN));
    if (!hasRecon && !hasMod) return null;
    const raw = sessionStorage.getItem(STORAGE_STAGE_CACHE);
    if (!raw) return null;
    const parsed = normalizeRoomState(JSON.parse(raw) as RoomPublicState);
    const hasAccess =
      Boolean(parsed.mod?.authenticated) ||
      (Boolean(parsed.roomActive) && Boolean(parsed.me?.playerId));
    return hasAccess ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedStage(state: RoomPublicState | null): void {
  try {
    if (
      !state ||
      (!state.mod?.authenticated && (!state.roomActive || !state.me?.playerId))
    ) {
      sessionStorage.removeItem(STORAGE_STAGE_CACHE);
      return;
    }
    sessionStorage.setItem(STORAGE_STAGE_CACHE, JSON.stringify(state));
  } catch {
    // Storage devre dışıysa sessizce devam et
  }
}

export interface ToastMessage {
  id: number;
  type: 'info' | 'error' | 'warning' | 'success';
  text: string;
}

export interface SavedPlayerSession {
  nickname: string;
  reconnectToken: string;
}

export interface BanState {
  reason: string;
  expiresAt: number | null;
}

export function useGameClient() {
  const [initialCachedStage] = useState(() => readCachedStage());
  const [roomState, setRoomState] = useState<RoomPublicState | null>(initialCachedStage);
  const [connected, setConnected] = useState(false);
  const [hasConnectedOnce, setHasConnectedOnce] = useState(false);
  const [banState, setBanState] = useState<BanState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [savedSession, setSavedSession] = useState<SavedPlayerSession | null>(null);
  const [savedProfile, setSavedProfile] = useState<SavedPlayerProfile | null>(() => readSavedProfile());
  const [hasEnteredStage, setHasEnteredStage] = useState(() => Boolean(initialCachedStage));
  const [autoReconnecting, setAutoReconnecting] = useState(
    () => Boolean(readStoredString('local', STORAGE_RECONNECT_TOKEN)) && !initialCachedStage
  );
  const [serverNow, setServerNow] = useState(() => initialCachedStage?.serverTime ?? Date.now());
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessagePublic[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [chatOpen, setChatOpenState] = useState(false);

  const clockOffsetRef = useRef(0);
  const socketRef = useRef<Socket | null>(null);
  const chatOpenRef = useRef(false);
  const roomStateRef = useRef<RoomPublicState | null>(initialCachedStage);
  const deviceIdRef = useRef<string>(getOrCreateDeviceId());
  const hasEnteredStageRef = useRef(Boolean(initialCachedStage));
  const prevStateMetaRef = useRef<{
    roomPhase: RoomPublicState['roomPhase'];
    activeRoundId: string | null;
    pendingQueueLen: number;
    waitingQueueLen: number;
  } | null>(
    initialCachedStage
      ? {
          roomPhase: initialCachedStage.roomPhase,
          activeRoundId: initialCachedStage.activeGame?.roundId ?? null,
          pendingQueueLen: initialCachedStage.mod?.pendingQueue.length ?? 0,
          waitingQueueLen: initialCachedStage.mod?.waitingQueue.length ?? 0,
        }
      : null
  );

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    const modToken = readStoredString('session', STORAGE_MOD_TOKEN);
    const initialReconnectToken = readStoredString('local', STORAGE_RECONNECT_TOKEN);
    const apiBase = import.meta.env.VITE_API_URL ?? '';
    const socket = io(apiBase || undefined, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      auth: {
        ...(modToken ? { modToken } : {}),
        ...(initialReconnectToken
          ? { reconnectToken: initialReconnectToken, deviceId: deviceIdRef.current }
          : {}),
      },
    });
    socketRef.current = socket;
    setSocketInstance(socket);

    const attemptReconnectOnDrop = () => {
      if (!hasEnteredStageRef.current) return;
      const recon = readStoredString('local', STORAGE_RECONNECT_TOKEN);
      if (!recon) return;
      socket.emit(
        'player:reconnect',
        { reconnectToken: recon, deviceId: deviceIdRef.current },
        (ack: ActionAck) => {
          if (
            !ack.ok &&
            (ack.code === 'INVALID_TOKEN' ||
              ack.code === 'NOT_FOUND' ||
              ack.code === 'NO_ACTIVE_ROOM')
          ) {
            writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
            writeCachedStage(null);
            setSavedSession(null);
            hasEnteredStageRef.current = false;
            setHasEnteredStage(false);
          }
          if (!ack.ok && ack.code === 'BANNED') {
            writeCachedStage(null);
            hasEnteredStageRef.current = false;
            setHasEnteredStage(false);
            setBanState({
              reason: ack.message ?? 'Bu odadan uzaklaştırıldınız.',
              expiresAt: ack.expiresAt ?? null,
            });
          }
        }
      );
    };

    const attemptAutoReconnect = () => {
      if (hasEnteredStageRef.current) {
        setAutoReconnecting(false);
        return;
      }
      const recon = readStoredString('local', STORAGE_RECONNECT_TOKEN);
      if (!recon) {
        setSavedSession(null);
        setAutoReconnecting(false);
        return;
      }
      setAutoReconnecting(true);
      socket.emit(
        'player:reconnect',
        { reconnectToken: recon, deviceId: deviceIdRef.current },
        (ack: ActionAck) => {
          setAutoReconnecting(false);
          if (ack.ok) {
            hasEnteredStageRef.current = true;
            setHasEnteredStage(true);
            setSavedSession(null);
            if (ack.nickname) {
              const nextProfile = { nickname: ack.nickname };
              writeSavedProfile(nextProfile);
              setSavedProfile(nextProfile);
            }
            const cached = readCachedAvatar();
            if (cached?.dataUrl) {
              void ensureCachedAvatarUploaded(cached.dataUrl, cached.avatarId).then((ensuredId) => {
                if (ensuredId && ensuredId !== cached.avatarId) {
                  socket.emit('player:update-avatar', { avatarId: ensuredId });
                }
              });
            }
            showToast('success', `${ack.nickname ?? 'Oyuncu'} olarak hesabına geri dönüldü!`);
          } else {
            if (
              ack.code === 'INVALID_TOKEN' ||
              ack.code === 'NOT_FOUND' ||
              ack.code === 'NO_ACTIVE_ROOM'
            ) {
              writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
            }
            setSavedSession(null);
            if (ack.code === 'BANNED') {
              setBanState({
                reason: ack.message ?? 'Bu odadan uzaklaştırıldınız.',
                expiresAt: ack.expiresAt ?? null,
              });
            }
          }
        }
      );
    };

    socket.on('connect', () => {
      setConnected(true);
      setHasConnectedOnce(true);
      setBanState(null);
      const currentModToken = readStoredString('session', STORAGE_MOD_TOKEN);
      if (currentModToken) {
        socket.emit('mod:auth', { token: currentModToken }, (ack?: ActionAck) => {
          if (ack?.ok && ack.reconnectToken) {
            writeStoredString('local', STORAGE_RECONNECT_TOKEN, ack.reconnectToken);
            setSavedSession(null);
          }
        });
      }
      if (hasEnteredStageRef.current) {
        setAutoReconnecting(false);
        attemptReconnectOnDrop();
      } else {
        attemptAutoReconnect();
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('connect_error', (err) => {
      setConnected(false);
      setAutoReconnecting(false);
      if (err.message === 'BANNED') {
        const errData = (err as Error & { data?: { reason?: string; expiresAt?: number | null } }).data;
        setBanState({
          reason: errData?.reason ?? 'Odaya erişiminiz engellenmiştir.',
          expiresAt: errData?.expiresAt ?? null,
        });
      } else if (err.message === 'IP_CONNECTION_LIMIT') {
        showToast('error', 'Aynı ağdan maksimum bağlantı sınırına ulaşıldı.');
      }
    });

    socket.on('room:state', (state: RoomPublicState) => {
      const normalized = normalizeRoomState(state);
      const prevMeta = prevStateMetaRef.current;
      const nextRoundId = normalized.activeGame?.roundId ?? null;
      const nextPendingLen = normalized.mod?.pendingQueue.length ?? 0;
      const nextWaitingLen = normalized.mod?.waitingQueue.length ?? 0;

      if (prevMeta) {
        const game = normalized.activeGame;
        if (game?.gameId === 'onu' && game.cardCue && nextRoundId !== prevMeta.activeRoundId) {
          void soundEngine.playCard(game.cardCue);
        } else if (normalized.roomPhase !== prevMeta.roomPhase && normalized.roomPhase !== 'podium') {
          soundEngine.playWhoosh();
        } else if (nextRoundId && nextRoundId !== prevMeta.activeRoundId) {
          soundEngine.playWhoosh();
        }

        if (
          normalized.mod?.authenticated &&
          (nextPendingLen > prevMeta.pendingQueueLen || nextWaitingLen > prevMeta.waitingQueueLen)
        ) {
          soundEngine.playNotification();
        }
      }

      prevStateMetaRef.current = {
        roomPhase: normalized.roomPhase,
        activeRoundId: nextRoundId,
        pendingQueueLen: nextPendingLen,
        waitingQueueLen: nextWaitingLen,
      };

      clockOffsetRef.current = normalized.serverTime - Date.now();
      setServerNow(normalized.serverTime);
      roomStateRef.current = normalized;
      setRoomState(normalized);

      if (!normalized.roomActive && !normalized.mod?.authenticated) {
        hasEnteredStageRef.current = false;
        setHasEnteredStage(false);
        writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
        writeCachedStage(null);
        setSavedSession(null);
      } else if (hasEnteredStageRef.current || normalized.mod?.authenticated) {
        writeCachedStage(normalized);
      }
    });

    socket.on('chat:history', (payload: { messages?: ChatMessagePublic[] }) => {
      if (Array.isArray(payload?.messages)) {
        setChatMessages(payload.messages);
      }
    });

    socket.on('chat:message', (msg: ChatMessagePublic) => {
      if (!msg || !msg.id) return;
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        const next = [...prev, msg];
        return next.length > 100 ? next.slice(next.length - 100) : next;
      });

      // Chat sessiz çalışır: asla ses çalmaz, yalnızca kapalıyken başkasının mesajında bildirim sayısını artırır
      const currentRoom = roomStateRef.current;
      const myPlayerId = currentRoom?.me?.playerId ?? null;
      const isModOnly = Boolean(currentRoom?.mod?.authenticated && !myPlayerId);
      const isMine = myPlayerId
        ? msg.senderId === myPlayerId
        : isModOnly && msg.senderId.startsWith('mod:');

      if (!chatOpenRef.current && !isMine) {
        setUnreadChatCount((c) => c + 1);
      }
    });

    socket.on('chat:cleared', () => {
      setChatMessages([]);
      setUnreadChatCount(0);
    });

    socket.on('chat:deleted', (payload: { messageId?: string }) => {
      if (!payload?.messageId) return;
      setChatMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
    });

    socket.on('player:admitted', (payload: { playerId: string; reconnectToken: string }) => {
      writeStoredString('local', STORAGE_RECONNECT_TOKEN, payload.reconnectToken);
      hasEnteredStageRef.current = true;
      setHasEnteredStage(true);
      setSavedSession(null);
      soundEngine.playAdmitted();
      showToast('success', 'Odaya kabul edildin! İyi eğlenceler 🎉');
    });

    socket.on('player:banned', (payload: { reason?: string; expiresAt?: number | null }) => {
      writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
      writeCachedStage(null);
      setSavedSession(null);
      hasEnteredStageRef.current = false;
      setHasEnteredStage(false);
      setBanState({
        reason: payload.reason ?? 'Odadan uzaklaştırıldınız.',
        expiresAt: payload.expiresAt ?? null,
      });
    });

    socket.on('rate_limit_warning', (payload: RateLimitWarningPayload) => {
      soundEngine.playWrong();
      showToast('warning', `${payload.message} (Kalan uyarı: ${payload.warningsRemaining})`);
    });

    const interval = setInterval(() => {
      setServerNow(Date.now() + clockOffsetRef.current);
    }, 250);

    return () => {
      clearInterval(interval);
      socket.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
    };
  }, [showToast]);

  const joinRoom = useCallback(
    async (input: {
      nickname: string;
      entryPin?: string;
      avatarId?: string;
      honeypot: string;
      formOpenedAt: number;
    }): Promise<ActionAck> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        return { ok: false, message: 'Sunucuya bağlanılıyor, lütfen tekrar deneyin.' };
      }

      return new Promise((resolve) => {
        socket.emit(
          'player:join',
          {
            nickname: input.nickname,
            ...(input.entryPin ? { entryPin: input.entryPin } : {}),
            ...(input.avatarId ? { avatarId: input.avatarId } : {}),
            deviceId: deviceIdRef.current,
            honeypot: input.honeypot,
            formOpenedAt: input.formOpenedAt,
          },
          (ack: ActionAck) => {
            if (ack.ok && ack.modToken) {
              writeStoredString('session', STORAGE_MOD_TOKEN, ack.modToken);
              socket.auth = { modToken: ack.modToken };
              showToast('success', 'Yönetici modu aktif 👑');
            }
            if (ack.ok) {
              const nextProfile = { nickname: ack.nickname ?? input.nickname.trim() };
              writeSavedProfile(nextProfile);
              setSavedProfile(nextProfile);
            }
            if (ack.ok && ack.reconnectToken) {
              writeStoredString('local', STORAGE_RECONNECT_TOKEN, ack.reconnectToken);
              setSavedSession(null);
            }
            if (ack.ok && !ack.waitingApproval) {
              hasEnteredStageRef.current = true;
              setHasEnteredStage(true);
            }
            if (!ack.ok && ack.message) {
              showToast('error', ack.message);
            }
            resolve(ack);
          }
        );
      });
    },
    [showToast]
  );

  const resumeSavedSession = useCallback(async (): Promise<ActionAck> => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) {
      return { ok: false, message: 'Sunucuya bağlanılıyor, lütfen tekrar deneyin.' };
    }
    const recon = savedSession?.reconnectToken ?? readStoredString('local', STORAGE_RECONNECT_TOKEN);
    if (!recon) {
      setSavedSession(null);
      return { ok: false, message: 'Kayıtlı oturum bulunamadı.' };
    }

    return new Promise((resolve) => {
      socket.emit(
        'player:reconnect',
        { reconnectToken: recon, deviceId: deviceIdRef.current },
        (ack: ActionAck) => {
          if (ack.ok) {
            hasEnteredStageRef.current = true;
            setHasEnteredStage(true);
            setSavedSession(null);
            showToast('success', `${ack.nickname ?? 'Oyuncu'} olarak sahneye dönüldü!`);
          } else {
            if (
              ack.code === 'INVALID_TOKEN' ||
              ack.code === 'NOT_FOUND' ||
              ack.code === 'NO_ACTIVE_ROOM'
            ) {
              writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
              setSavedSession(null);
            }
            if (ack.code === 'BANNED') {
              setBanState({
                reason: ack.message ?? 'Bu odadan uzaklaştırıldınız.',
                expiresAt: ack.expiresAt ?? null,
              });
            } else if (ack.message) {
              showToast('error', ack.message);
            }
          }
          resolve(ack);
        }
      );
    });
  }, [savedSession, showToast]);

  const discardSavedSession = useCallback(() => {
    writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
    writeCachedStage(null);
    setSavedSession(null);
  }, []);

  const startAsNewUser = useCallback(() => {
    writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
    writeCachedStage(null);
    writeSavedProfile(null);
    clearCachedAvatar();
    setSavedSession(null);
    setSavedProfile(null);
    hasEnteredStageRef.current = false;
    setHasEnteredStage(false);
  }, []);

  const markStageEntered = useCallback(() => {
    hasEnteredStageRef.current = true;
    setHasEnteredStage(true);
  }, []);

  const leaveRoom = useCallback(async (clearProfile = false) => {
    hasEnteredStageRef.current = false;
    setHasEnteredStage(false);
    writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
    writeCachedStage(null);
    setSavedSession(null);
    if (clearProfile) {
      writeSavedProfile(null);
      clearCachedAvatar();
      setSavedProfile(null);
    }
    setChatMessages([]);
    setUnreadChatCount(0);
    chatOpenRef.current = false;
    setChatOpenState(false);
    const socket = socketRef.current;
    if (socket && socket.connected) {
      await new Promise<void>((resolve) => {
        socket.emit('player:leave', {}, () => resolve());
      });
    }
  }, []);

  const setChatOpen = useCallback((nextOpen: boolean) => {
    chatOpenRef.current = nextOpen;
    setChatOpenState(nextOpen);
    if (nextOpen) {
      setUnreadChatCount(0);
    }
  }, []);

  const sendChatMessage = useCallback(
    async (text: string): Promise<ActionAck> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        showToast('error', 'Sunucu bağlantısı yok.');
        return { ok: false, message: 'Sunucu bağlantısı yok.' };
      }
      return new Promise((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          const msg =
            'Sohbet sunucusu yanıt vermedi. Sunucu güncelleniyor olabilir, birkaç saniye sonra tekrar dene.';
          showToast('error', msg);
          resolve({ ok: false, code: 'TIMEOUT', message: msg });
        }, 7000);

        socket.emit('chat:send', { text }, (ack: ActionAck) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!ack.ok && ack.message) {
            showToast('error', ack.message);
          }
          resolve(ack);
        });
      });
    },
    [showToast]
  );

  const returnFromAfk = useCallback(async (): Promise<ActionAck> => {
    const socket = socketRef.current;
    if (!socket) return { ok: false };
    return new Promise((resolve) => {
      socket.emit('player:return-from-afk', { confirm: true }, (ack: ActionAck) => {
        if (ack.ok) showToast('success', 'Oyuna geri döndün! 🔥');
        resolve(ack);
      });
    });
  }, [showToast]);

  const sendGameAction = useCallback(
    async (action: GameActionInput): Promise<ActionAck> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        return { ok: false, message: 'Bağlantı yok.' };
      }
      return new Promise((resolve) => {
        socket.emit('game:action', action, (ack: ActionAck) => {
          if (!ack.ok && ack.code !== 'DUPLICATE_OR_STALE' && ack.message) {
            soundEngine.playWrong();
            showToast('error', ack.message);
          } else if (ack.ok && ack.message) {
            showToast('info', ack.message);
          }
          resolve(ack);
        });
      });
    },
    [showToast]
  );

  const loginModerator = useCallback(
    async (pin: string): Promise<{ ok: boolean; message?: string }> => {
      try {
        const apiBase = import.meta.env.VITE_API_URL ?? '';
        const res = await fetch(`${apiBase}/api/mod/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ pin }),
        });
        const data = (await res.json()) as { ok: boolean; token?: string; message?: string };
        if (!res.ok || !data.ok || !data.token) {
          return { ok: false, message: data.message ?? 'Giriş başarısız.' };
        }

        writeStoredString('session', STORAGE_MOD_TOKEN, data.token);
        hasEnteredStageRef.current = true;
        setHasEnteredStage(true);
        setBanState(null);
        const socket = socketRef.current;
        if (socket) {
          socket.auth = { modToken: data.token };
          // Önceki yasaklı veya yarım kalmış bağlantıyı tamamen sıfırla ve yeni modToken ile el sıkış
          socket.disconnect();
          socket.connect();
          await new Promise<void>((resolve) => {
            const handleModAuthAck = (ack?: ActionAck) => {
              if (ack?.ok && ack.reconnectToken) {
                writeStoredString('local', STORAGE_RECONNECT_TOKEN, ack.reconnectToken);
                setSavedSession(null);
              }
              resolve();
            };
            if (socket.connected) {
              socket.emit('mod:auth', { token: data.token }, handleModAuthAck);
            } else {
              const onConn = () => {
                socket.off('connect', onConn);
                socket.emit('mod:auth', { token: data.token }, handleModAuthAck);
              };
              socket.on('connect', onConn);
              setTimeout(() => {
                socket.off('connect', onConn);
                resolve();
              }, 3000);
            }
          });
        }
        showToast('success', 'Moderatör paneli açıldı 👑');
        return { ok: true };
      } catch {
        return { ok: false, message: 'Sunucuya ulaşılamadı.' };
      }
    },
    [showToast]
  );

  const logoutModerator = useCallback(async () => {
    hasEnteredStageRef.current = false;
    setHasEnteredStage(false);
    writeStoredString('session', STORAGE_MOD_TOKEN, null);
    writeStoredString('local', STORAGE_RECONNECT_TOKEN, null);
    writeCachedStage(null);
    setSavedSession(null);
    setChatMessages([]);
    setUnreadChatCount(0);
    chatOpenRef.current = false;
    setChatOpenState(false);
    setRoomState((prev) => (prev ? { ...prev, mod: undefined, me: null } : null));
    const apiBase = import.meta.env.VITE_API_URL ?? '';
    await fetch(`${apiBase}/api/mod/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
    const socket = socketRef.current;
    if (socket) {
      if (socket.connected) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 600);
          socket.emit('mod:logout', {}, () => {
            clearTimeout(timer);
            resolve();
          });
        });
      }
      socket.auth = {};
      socket.disconnect().connect();
    }
  }, []);

  const startGame = useCallback(
    async (gameId: GameId, practiceBots?: number): Promise<ActionAck> => {
      const socket = socketRef.current;
      if (!socket) return { ok: false };
      return new Promise((resolve) => {
        socket.emit('mod:start-game', { gameId, practiceBots }, (ack: ActionAck) => {
          if (!ack.ok && ack.message) showToast('error', ack.message);
          resolve(ack);
        });
      });
    },
    [showToast]
  );

  const sendModAction = useCallback(
    async (action: ModActionInput): Promise<ActionAck> => {
      const socket = socketRef.current;
      if (!socket) return { ok: false };
      return new Promise((resolve) => {
        socket.emit('mod:action', action, (ack: ActionAck) => {
          if (!ack.ok && ack.message) {
            showToast('error', ack.message);
          } else if (ack.ok && ack.message) {
            showToast('success', ack.message);
          }
          resolve(ack);
        });
      });
    },
    [showToast]
  );

  const retryFromBan = useCallback(() => {
    setBanState(null);
    const socket = socketRef.current;
    if (socket) {
      socket.disconnect().connect();
    }
  }, []);

  return {
    roomState,
    connected,
    hasConnectedOnce,
    socket: socketInstance,
    banState,
    toast,
    savedSession,
    savedProfile,
    hasEnteredStage,
    autoReconnecting,
    serverNow,
    chatMessages,
    unreadChatCount,
    chatOpen,
    setChatOpen,
    sendChatMessage,
    joinRoom,
    resumeSavedSession,
    discardSavedSession,
    startAsNewUser,
    leaveRoom,
    markStageEntered,
    returnFromAfk,
    sendGameAction,
    loginModerator,
    logoutModerator,
    startGame,
    sendModAction,
    retryFromBan,
    showToast,
  };
}
