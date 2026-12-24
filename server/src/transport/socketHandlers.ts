import crypto from 'node:crypto';
import cookie from 'node:querystring';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import {
  ChatSendSchema,
  GameActionSchema,
  ModActionSchema,
  ModStartGameSchema,
  PlayerJoinSchema,
  PlayerReconnectSchema,
  PlayerReturnFromAfkSchema,
  PlayerUpdateAvatarSchema,
  VoiceJoinSchema,
  VoiceModeSchema,
  VoiceModKickSchema,
  VoiceMuteSchema,
  VoiceRelayTargetsSchema,
  VoiceSignalSchema,
  type ActionAck,
  type BanScope,
  type ChatMessagePublic,
  type VoicePeerPublic,
} from '@yilbasi/shared';
import type { AppConfig } from '../config/env.js';
import type { RoomManager } from '../engine/RoomManager.js';
import type { PersistenceStore } from '../persistence/sqlite.js';
import {
  hashIp,
  signModeratorToken,
  verifyModeratorToken,
  verifyStealthModCredentials,
} from '../security/auth.js';
import { IpConnectionTracker, SlidingWindowLimiter, SocketTokenBucket } from '../security/rateLimit.js';
import { MOD_COOKIE_NAME } from './httpRoutes.js';

const MAX_PACKET_BYTES = 4096;
const MAX_VOICE_SIGNAL_BYTES = 16384;

interface SocketSessionData {
  ipHash: string;
  countedInIpTracker: boolean;
  playerId: string | null;
  waitingId: string | null;
  deviceId: string | null;
  modSessionId: string | null;
  modExpiresAt: number | null;
  bucket: SocketTokenBucket;
}

function parseModTokenFromHandshake(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.modToken;
  if (typeof authToken === 'string' && authToken.length > 0) {
    return authToken;
  }

  const rawCookie = socket.handshake.headers.cookie;
  if (typeof rawCookie === 'string' && rawCookie.length > 0) {
    const parts = rawCookie.split(';');
    for (const part of parts) {
      const [k, ...v] = part.trim().split('=');
      if (k === MOD_COOKIE_NAME) {
        return decodeURIComponent(v.join('='));
      }
    }
  }
  return null;
}

function isPayloadWithinLimit(payload: unknown, maxBytes = MAX_PACKET_BYTES): boolean {
  if (payload === undefined || payload === null) return true;
  try {
    return Buffer.byteLength(JSON.stringify(payload), 'utf8') <= maxBytes;
  } catch {
    return false;
  }
}

export function attachSocketHandlers(
  io: SocketIOServer,
  deps: {
    config: AppConfig;
    room: RoomManager;
    store: PersistenceStore;
    ipTracker: IpConnectionTracker;
  }
): {
  broadcastState: () => void;
  handleRoomClosed: () => void;
  broadcastChatCleared: () => void;
  broadcastChatDeleted: (messageId: string) => void;
  notifyAdmitted: (waitingId: string, payload: { playerId: string; reconnectToken: string }) => void;
  disconnectRemoved: (playerId: string) => void;
  disconnectBanned: (
    playerId: string,
    ipHash: string,
    deviceId: string,
    scope: BanScope,
    reason: string,
    expiresAt: number | null
  ) => void;
} {
  const { config, room, store, ipTracker } = deps;
  const sessions = new Map<string, SocketSessionData>();
  const voicePeers = new Map<string, VoicePeerPublic>();
  const voiceRelayTargets = new Map<string, Set<string>>();
  let activeVoiceSpeaker: { peerId: string; nickname: string } | null = null;
  const voiceSignalLimiter = new SlidingWindowLimiter(160, 1000);
  const voicePcmLimiter = new SlidingWindowLimiter(65, 1000);

  room.setConnectionsCountProvider(() => ipTracker.getTotalConnections());

  function isSessionActiveMod(session: SocketSessionData, now = Date.now()): boolean {
    return Boolean(session.modSessionId && session.modExpiresAt && session.modExpiresAt > now);
  }

  function hasActiveModOnIp(ipHash: string, now = Date.now()): boolean {
    for (const s of sessions.values()) {
      if (s.ipHash === ipHash && isSessionActiveMod(s, now)) {
        return true;
      }
    }
    return false;
  }

  function isPrivateOrLoopbackIp(ip: string): boolean {
    const clean = ip.replace(/^::ffff:/, '');
    return (
      clean === '127.0.0.1' ||
      clean === '::1' ||
      clean.startsWith('10.') ||
      clean.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(clean)
    );
  }

  function resolveSocketIp(socket: Socket): string {
    const rawIp = socket.handshake.address || '127.0.0.1';
    const shouldUseForwarded =
      config.trustProxy || (config.nodeEnv === 'production' && isPrivateOrLoopbackIp(rawIp));
    if (shouldUseForwarded) {
      const cfIp = socket.handshake.headers['cf-connecting-ip'];
      if (typeof cfIp === 'string' && cfIp.trim().length > 0) {
        return cfIp.trim();
      }
      const xff = socket.handshake.headers['x-forwarded-for'];
      if (typeof xff === 'string' && xff.length > 0) {
        return xff.split(',')[0]!.trim();
      }
    }
    return rawIp;
  }

  io.use((socket, next) => {
    const ip = resolveSocketIp(socket);
    const ipHash = hashIp(ip, config.jwtSecret);

    // Önce moderatör kimliğini doğrula: moderatör kendi odasından asla ban/IP limitiyle kilitlenmez
    const token = parseModTokenFromHandshake(socket);
    const modPayload = verifyModeratorToken(token, config.jwtSecret);
    const isMod = Boolean(modPayload);

    if (!isMod) {
      const ban = store.isBanned(ipHash);
      if (ban) {
        const err = new Error('BANNED') as Error & { data?: unknown };
        err.data = { reason: ban.reason, expiresAt: ban.expiresAt };
        return next(err);
      }

      if (!ipTracker.tryAcquire(ipHash)) {
        return next(new Error('IP_CONNECTION_LIMIT'));
      }
    }

    const countedInIpTracker = isMod ? ipTracker.tryAcquire(ipHash) : true;
    const sec = room.getSecuritySettings();

    sessions.set(socket.id, {
      ipHash,
      countedInIpTracker,
      playerId: null,
      waitingId: null,
      deviceId: null,
      modSessionId: modPayload ? modPayload.sid : null,
      modExpiresAt: modPayload ? modPayload.exp : null,
      bucket: new SocketTokenBucket(
        sec.rateLimitMaxPerSec,
        sec.rateLimitMaxPerSec,
        sec.rateLimitWarnings
      ),
    });

    return next();
  });

  function sendStateToSocket(socket: Socket, session: SocketSessionData): void {
    const isMod = Boolean(session.modSessionId && session.modExpiresAt && session.modExpiresAt > Date.now());
    const pubState = room.getPublicStateForViewer({
      playerId: session.playerId,
      waitingId: session.waitingId,
      isMod,
    });
    socket.emit('room:state', pubState);
  }

  function isStageAuthorized(session: SocketSessionData, now = Date.now()): boolean {
    return Boolean(session.playerId || isSessionActiveMod(session, now));
  }

  function maskChatForViewer(msg: ChatMessagePublic, isMod: boolean): ChatMessagePublic {
    return isMod ? msg : { ...msg, isModerator: false };
  }

  function maskVoicePeersForViewer(peers: VoicePeerPublic[], isMod: boolean): VoicePeerPublic[] {
    return isMod ? peers : peers.map((p) => ({ ...p, isModerator: false }));
  }

  function sendCommsSyncToSocket(socket: Socket, session: SocketSessionData): void {
    if (!isStageAuthorized(session)) return;
    const isMod = isSessionActiveMod(session);
    socket.emit('chat:history', {
      messages: room.getChatHistory().map((m) => maskChatForViewer(m, isMod)),
    });
    socket.emit('voice:peers', {
      peers: maskVoicePeersForViewer(Array.from(voicePeers.values()), isMod),
    });
  }

  function broadcastToAuthorized(event: string, payload: unknown): void {
    const now = Date.now();
    for (const [socketId, session] of sessions.entries()) {
      if (!isStageAuthorized(session, now)) continue;
      io.sockets.sockets.get(socketId)?.emit(event, payload);
    }
  }

  function broadcastVoicePeers(): void {
    const now = Date.now();
    const peersList = Array.from(voicePeers.values());
    for (const [socketId, session] of sessions.entries()) {
      if (!isStageAuthorized(session, now)) continue;
      const isMod = isSessionActiveMod(session, now);
      io.sockets.sockets.get(socketId)?.emit('voice:peers', {
        peers: maskVoicePeersForViewer(peersList, isMod),
      });
    }
  }

  function broadcastVoiceSpeaker(): void {
    broadcastToAuthorized('voice:speaker', { speaker: activeVoiceSpeaker });
  }

  function removeVoicePeer(socketId: string): boolean {
    voiceRelayTargets.delete(socketId);
    for (const targets of voiceRelayTargets.values()) {
      targets.delete(socketId);
    }
    if (!voicePeers.has(socketId)) return false;
    voicePeers.delete(socketId);
    if (activeVoiceSpeaker?.peerId === socketId) {
      activeVoiceSpeaker = null;
      broadcastVoiceSpeaker();
    }
    for (const peerId of voicePeers.keys()) {
      io.sockets.sockets.get(peerId)?.emit('voice:peer-left', { peerId: socketId });
    }
    broadcastVoicePeers();
    return true;
  }

  function broadcastChatCleared(): void {
    broadcastToAuthorized('chat:cleared', {});
  }

  function broadcastChatDeleted(messageId: string): void {
    broadcastToAuthorized('chat:deleted', { messageId });
  }

  function broadcastState(): void {
    for (const [socketId, session] of sessions.entries()) {
      const socket = io.sockets.sockets.get(socketId);
      if (socket) {
        sendStateToSocket(socket, session);
      }
    }
  }

  function handleRoomClosed(): void {
    const now = Date.now();
    for (const [socketId, session] of sessions.entries()) {
      if (!isSessionActiveMod(session, now)) {
        session.playerId = null;
        session.waitingId = null;
        removeVoicePeer(socketId);
      }
    }
  }

  function notifyAdmitted(
    waitingId: string,
    payload: { playerId: string; reconnectToken: string }
  ): void {
    for (const [socketId, session] of sessions.entries()) {
      if (session.waitingId === waitingId) {
        session.waitingId = null;
        session.playerId = payload.playerId;
        room.setPlayerConnected(payload.playerId, true);
        const socket = io.sockets.sockets.get(socketId);
        socket?.emit('player:admitted', payload);
        if (socket) {
          sendCommsSyncToSocket(socket, session);
        }
      }
    }
  }

  function disconnectRemoved(playerId: string): void {
    for (const [socketId, session] of sessions.entries()) {
      if (session.playerId === playerId) {
        session.playerId = null;
        removeVoicePeer(socketId);
      }
    }
  }

  function disconnectBanned(
    playerId: string,
    ipHash: string,
    deviceId: string,
    scope: BanScope,
    reason: string,
    expiresAt: number | null
  ): void {
    const now = Date.now();
    for (const [socketId, session] of sessions.entries()) {
      // Aktif moderatör oturumları asla yanlışlıkla aynı IP nedeniyle atılmaz
      if (isSessionActiveMod(session, now)) continue;

      const matchesPlayer = session.playerId === playerId;
      const matchesDevice = Boolean(deviceId && session.deviceId === deviceId);
      const matchesIp = scope !== 'device' && session.ipHash === ipHash;

      if (matchesPlayer || matchesDevice || matchesIp) {
        removeVoicePeer(socketId);
        const socket = io.sockets.sockets.get(socketId);
        socket?.emit('player:banned', { reason, expiresAt });
        socket?.disconnect(true);
      }
    }
  }

  function guardEvent(
    socket: Socket,
    session: SocketSessionData,
    payload: unknown,
    ack?: (res: ActionAck) => void
  ): boolean {
    if (!isPayloadWithinLimit(payload)) {
      ack?.({ ok: false, code: 'PAYLOAD_TOO_LARGE', message: 'Paket boyutu sınırı (4KB) aşıldı.' });
      return false;
    }

    const now = Date.now();
    const sec = room.getSecuritySettings();
    const isMod = isSessionActiveMod(session, now);

    // Rate limit kapalıysa veya moderatör muafsa hız sınırını atla
    if (!sec.rateLimitEnabled || (isMod && sec.rateLimitExemptMods)) {
      return true;
    }

    session.bucket.configure(
      sec.rateLimitMaxPerSec,
      sec.rateLimitMaxPerSec,
      sec.rateLimitWarnings
    );

    const bucketRes = session.bucket.consume(now);
    if (!bucketRes.allowed) {
      if (bucketRes.shouldWarn) {
        socket.emit('rate_limit_warning', {
          message: 'Çok hızlı istek gönderiyorsunuz. Lütfen yavaşlayın.',
          warningsRemaining: bucketRes.warningsRemaining,
        });
      }
      if (bucketRes.shouldBan) {
        if (sec.rateLimitAction === 'warn-only') {
          socket.emit('rate_limit_warning', {
            message: 'Çok hızlı istek gönderdiğiniz için isteğiniz geçici olarak durduruldu.',
            warningsRemaining: 0,
          });
        } else {
          const banMs = sec.rateLimitBanMinutes * 60_000;
          const expiresAt = now + banMs;
          const reason = `Aşırı hızlı istek nedeniyle ${sec.rateLimitBanMinutes} dakika geçici engel aldınız.`;

          // Cihaz kimliği varsa sadece cihazı engelle; yoksa ve aynı IP'de moderatör yoksa IP'yi geçici engelle
          if (session.deviceId) {
            store.addBan({
              ipHash: session.ipHash,
              deviceId: session.deviceId,
              reason: `Rate limit aşımı (${sec.rateLimitBanMinutes} dk geçici cihaz engeli)`,
              scope: 'device',
              bannedBy: 'system:rate-limit',
              expiresAt,
            });
          } else if (!hasActiveModOnIp(session.ipHash, now)) {
            store.addBan({
              ipHash: session.ipHash,
              deviceId: null,
              reason: `Rate limit aşımı (${sec.rateLimitBanMinutes} dk geçici engel)`,
              scope: 'ip',
              bannedBy: 'system:rate-limit',
              expiresAt,
            });
          }

          socket.emit('player:banned', {
            reason,
            expiresAt,
          });
          socket.disconnect(true);
        }
      }
      ack?.({ ok: false, code: 'RATE_LIMITED', message: 'Çok hızlı istek gönderildi.' });
      return false;
    }

    return true;
  }

  function ensureModSessionPlayer(session: SocketSessionData): {
    playerId: string;
    nickname: string;
    reconnectToken: string;
  } | null {
    if (!isSessionActiveMod(session)) return null;
    const ensured = room.ensureModeratorPlayer({
      ipHash: session.ipHash,
      deviceId: session.deviceId,
    });
    session.playerId = ensured.playerId;
    session.waitingId = null;
    return ensured;
  }

  io.on('connection', (socket) => {
    const session = sessions.get(socket.id);
    if (!session) {
      socket.disconnect(true);
      return;
    }

    if (!session.playerId) {
      const parsedAuthReconnect = PlayerReconnectSchema.safeParse({
        reconnectToken: socket.handshake.auth?.reconnectToken,
        deviceId: socket.handshake.auth?.deviceId,
      });
      if (parsedAuthReconnect.success) {
        session.deviceId = parsedAuthReconnect.data.deviceId;
        const res = room.reconnectByToken(
          parsedAuthReconnect.data.reconnectToken,
          parsedAuthReconnect.data.deviceId,
          session.ipHash,
          isSessionActiveMod(session)
        );
        if (res.ok && res.playerId) {
          session.playerId = res.playerId;
          session.waitingId = null;
        }
      }
    }

    if (isSessionActiveMod(session) && !session.playerId) {
      ensureModSessionPlayer(session);
    }

    sendStateToSocket(socket, session);
    sendCommsSyncToSocket(socket, session);

    socket.on('mod:auth', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const token =
        typeof payload === 'object' &&
        payload !== null &&
        'token' in payload &&
        typeof (payload as { token: unknown }).token === 'string'
          ? (payload as { token: string }).token
          : parseModTokenFromHandshake(socket);

      const modPayload = verifyModeratorToken(token, config.jwtSecret);
      if (!modPayload) {
        session.modSessionId = null;
        session.modExpiresAt = null;
        ack?.({ ok: false, code: 'UNAUTHORIZED', message: 'Geçersiz moderatör oturumu.' });
        return;
      }

      session.modSessionId = modPayload.sid;
      session.modExpiresAt = modPayload.exp;
      session.bucket.resetWarnings();
      let ensured: { playerId: string; nickname: string; reconnectToken: string } | null = null;
      if (session.playerId && room.hasPlayer(session.playerId)) {
        room.setPlayerModerator(session.playerId, true);
      } else {
        ensured = ensureModSessionPlayer(session);
      }
      sendStateToSocket(socket, session);
      sendCommsSyncToSocket(socket, session);
      ack?.({
        ok: true,
        ...(session.playerId ? { playerId: session.playerId } : {}),
        ...(ensured ? { nickname: ensured.nickname, reconnectToken: ensured.reconnectToken } : {}),
      });
    });

    socket.on('mod:logout', (_payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, undefined, ack)) return;
      removeVoicePeer(socket.id);
      const prevPlayerId = session.playerId;
      session.modSessionId = null;
      session.modExpiresAt = null;
      session.playerId = null;
      session.waitingId = null;
      if (prevPlayerId) {
        room.leavePlayer(prevPlayerId);
      }
      sendStateToSocket(socket, session);
      ack?.({ ok: true });
    });

    socket.on('player:join', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const parsed = PlayerJoinSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz katılım verisi.' });
        return;
      }

      session.deviceId = parsed.data.deviceId;

      let issuedModToken: string | undefined;
      if (verifyStealthModCredentials(parsed.data.nickname, parsed.data.entryPin ?? '')) {
        const modSessionId = `mod-${crypto.randomUUID().slice(0, 12)}`;
        const modExpiresAt = Date.now() + 12 * 60 * 60 * 1000;
        issuedModToken = signModeratorToken(modSessionId, session.ipHash, config.jwtSecret);
        session.modSessionId = modSessionId;
        session.modExpiresAt = modExpiresAt;
        session.bucket.resetWarnings();
      }

      const res = room.joinOrReconnectPlayer(parsed.data, {
        ipHash: session.ipHash,
        isModAuthenticated: isSessionActiveMod(session),
      });

      if (res.ok && res.playerId) {
        session.playerId = res.playerId;
        session.waitingId = null;
      } else if (res.ok && res.waitingApproval && res.waitingId) {
        session.waitingId = res.waitingId;
      }

      sendStateToSocket(socket, session);
      sendCommsSyncToSocket(socket, session);
      ack?.({
        ok: res.ok,
        code: res.code,
        message: res.message,
        reconnectToken: res.reconnectToken,
        modToken: issuedModToken,
        playerId: res.playerId,
        waitingApproval: res.waitingApproval,
      });
    });

    socket.on('player:reconnect', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const parsed = PlayerReconnectSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz oturum verisi.' });
        return;
      }

      session.deviceId = parsed.data.deviceId;
      let res = room.reconnectByToken(
        parsed.data.reconnectToken,
        parsed.data.deviceId,
        session.ipHash,
        isSessionActiveMod(session)
      );

      if (res.ok && res.playerId) {
        session.playerId = res.playerId;
        session.waitingId = null;
      } else if (!res.ok && isSessionActiveMod(session)) {
        const ensured = ensureModSessionPlayer(session);
        if (ensured) {
          res = {
            ok: true,
            playerId: ensured.playerId,
            nickname: ensured.nickname,
            reconnectToken: ensured.reconnectToken,
          };
        }
      }

      sendStateToSocket(socket, session);
      sendCommsSyncToSocket(socket, session);
      ack?.(res);
    });

    socket.on('player:peek-session', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const parsed = PlayerReconnectSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA' });
        return;
      }

      const res = room.peekReconnectSession(
        parsed.data.reconnectToken,
        parsed.data.deviceId,
        session.ipHash,
        isSessionActiveMod(session)
      );
      ack?.(res);
    });

    socket.on('player:leave', (_payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, undefined, ack)) return;
      removeVoicePeer(socket.id);
      const prevPlayerId = session.playerId;
      session.playerId = null;
      session.waitingId = null;
      if (prevPlayerId) {
        room.leavePlayer(prevPlayerId);
      }
      sendStateToSocket(socket, session);
      ack?.({ ok: true });
    });

    socket.on('player:return-from-afk', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if ((!session.playerId || !room.hasPlayer(session.playerId)) && isSessionActiveMod(session)) {
        ensureModSessionPlayer(session);
        sendStateToSocket(socket, session);
      }
      const parsed = PlayerReturnFromAfkSchema.safeParse(payload);
      if (!parsed.success || !session.playerId) {
        ack?.({ ok: false, code: 'INVALID_REQUEST', message: 'Geçersiz istek.' });
        return;
      }
      const res = room.returnFromAfk(session.playerId);
      ack?.(res);
    });

    socket.on('player:update-avatar', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if ((!session.playerId || !room.hasPlayer(session.playerId)) && isSessionActiveMod(session)) {
        ensureModSessionPlayer(session);
        sendStateToSocket(socket, session);
      }
      if (!session.playerId) {
        ack?.({ ok: false, code: 'NOT_JOINED', message: 'Önce rumuz ile giriş yapmalısınız.' });
        return;
      }
      const parsed = PlayerUpdateAvatarSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz profil fotoğrafı verisi.' });
        return;
      }
      const res = room.updatePlayerAvatar(session.playerId, parsed.data.avatarId);
      ack?.(res);
    });

    socket.on('game:action', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if ((!session.playerId || !room.hasPlayer(session.playerId)) && isSessionActiveMod(session)) {
        ensureModSessionPlayer(session);
        sendStateToSocket(socket, session);
      }
      if (!session.playerId) {
        ack?.({ ok: false, code: 'NOT_JOINED', message: 'Önce rumuz ile giriş yapmalısınız.' });
        return;
      }

      const parsed = GameActionSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz oyun paketi.' });
        return;
      }

      const res = room.handlePlayerGameAction(session.playerId, parsed.data);
      ack?.(res);
    });

    socket.on('mod:start-game', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if (!session.modSessionId || !session.modExpiresAt || session.modExpiresAt <= Date.now()) {
        session.modSessionId = null;
        session.modExpiresAt = null;
        ack?.({ ok: false, code: 'UNAUTHORIZED', message: 'Bu işlem için moderatör yetkisi gereklidir.' });
        return;
      }

      const parsed = ModStartGameSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz oyun başlatma verisi.' });
        return;
      }

      if (parsed.data.practiceBots && (!session.playerId || !room.hasPlayer(session.playerId))) {
        ensureModSessionPlayer(session);
      }
      const res = room.startGame(parsed.data.gameId, {
        practiceBots: parsed.data.practiceBots,
        playerId: session.playerId,
        settings: parsed.data.settings,
      });
      ack?.(res);
    });

    socket.on('mod:action', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if (!session.modSessionId || !session.modExpiresAt || session.modExpiresAt <= Date.now()) {
        session.modSessionId = null;
        session.modExpiresAt = null;
        ack?.({ ok: false, code: 'UNAUTHORIZED', message: 'Yetkisiz moderatör aksiyonu reddedildi.' });
        return;
      }

      const parsed = ModActionSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz moderatör paketi.' });
        return;
      }

      const res = room.handleModAction(parsed.data, session.modSessionId, Date.now(), {
        ipHash: session.ipHash,
        deviceId: session.deviceId,
      });

      if (res.ok) {
        if (parsed.data.kind === 'switch-test-seat') {
          session.playerId = parsed.data.playerId;
          session.waitingId = null;
          sendStateToSocket(socket, session);
        } else if (parsed.data.kind === 'add-test-seats') {
          if (!session.playerId || !room.hasPlayer(session.playerId)) {
            const firstSeatId = room.getFirstTestSeatId();
            if (firstSeatId) {
              session.playerId = firstSeatId;
              session.waitingId = null;
              sendStateToSocket(socket, session);
            }
          }
        } else if (parsed.data.kind === 'clear-test-seats') {
          if (session.playerId && !room.hasPlayer(session.playerId)) {
            session.playerId = null;
            ensureModSessionPlayer(session);
            sendStateToSocket(socket, session);
          }
        }
      }

      ack?.(res);
    });

    socket.on('chat:send', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const isMod = isSessionActiveMod(session);
      if (!session.playerId && !isMod) {
        ack?.({ ok: false, code: 'NOT_JOINED', message: 'Sohbete yazmak için önce odaya katılmalısınız.' });
        return;
      }

      const parsed = ChatSendSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Mesaj 1 ile 240 karakter arasında olmalıdır.' });
        return;
      }

      const res = room.addChatMessage(
        {
          playerId: session.playerId,
          isMod,
          modSessionId: session.modSessionId,
        },
        parsed.data.text
      );

      if (!res.ok) {
        ack?.({ ok: false, code: res.code, message: res.message });
        return;
      }

      const msg: ChatMessagePublic = res.message;
      const now = Date.now();
      for (const [socketId, s] of sessions.entries()) {
        if (!isStageAuthorized(s, now)) continue;
        io.sockets.sockets.get(socketId)?.emit('chat:message', maskChatForViewer(msg, isSessionActiveMod(s, now)));
      }
      ack?.({ ok: true });
    });

    socket.on(
      'voice:join',
      (
        payload: unknown,
        ack?: (
          res: ActionAck & {
            selfPeerId?: string;
            peers?: VoicePeerPublic[];
            iceServers?: AppConfig['voiceIceServers'];
          }
        ) => void
      ) => {
        if (!guardEvent(socket, session, payload, ack)) return;
        const isMod = isSessionActiveMod(session);
        if (!session.playerId && !isMod) {
          ack?.({ ok: false, code: 'NOT_JOINED', message: 'Sesli sohbete katılmak için odaya girmelisiniz.' });
          return;
        }

        const parsed = VoiceJoinSchema.safeParse(payload ?? {});
        if (!parsed.success) {
          ack?.({ ok: false, code: 'INVALID_SCHEMA', message: 'Geçersiz sesli katılım verisi.' });
          return;
        }

        if (!voicePeers.has(socket.id) && voicePeers.size >= 24) {
          ack?.({ ok: false, code: 'VOICE_FULL', message: 'Sesli sohbet şu an maksimum kapasitede (24 kişi).' });
          return;
        }

        const player = session.playerId ? room.getPlayer(session.playerId) : undefined;
        const existingPeers = Array.from(voicePeers.values()).filter((p) => p.peerId !== socket.id);

        const peerInfo: VoicePeerPublic = {
          peerId: socket.id,
          playerId: player ? player.id : null,
          nickname: player ? player.nickname : 'Ece',
          avatarColor: player ? player.avatarColor : '#C91868',
          avatarUrl: player?.avatarUrl,
          isModerator: Boolean(isMod || player?.isModeratorPlayer),
          isMuted: true, // Sadece Bas-Konuş: katılımda mikrofon kapalı başlar
          isListenOnly: parsed.data.listenOnly,
          joinedAt: Date.now(),
        };

        voicePeers.set(socket.id, peerInfo);
        broadcastVoicePeers();

        ack?.({
          ok: true,
          selfPeerId: socket.id,
          peers: existingPeers,
          iceServers: config.voiceIceServers,
          activeSpeaker: activeVoiceSpeaker,
        } as ActionAck & {
          selfPeerId?: string;
          peers?: VoicePeerPublic[];
          iceServers?: AppConfig['voiceIceServers'];
          activeSpeaker?: { peerId: string; nickname: string } | null;
        });
      }
    );

    socket.on('voice:leave', (_payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, undefined, ack)) return;
      removeVoicePeer(socket.id);
      ack?.({ ok: true });
    });

    socket.on(
      'voice:talk-start',
      (
        _payload: unknown,
        ack?: (res: ActionAck & { speaker?: { peerId: string; nickname: string } | null }) => void
      ) => {
        if (!guardEvent(socket, session, undefined, ack)) return;
        const peer = voicePeers.get(socket.id);
        if (!peer) {
          ack?.({ ok: false, code: 'NOT_IN_VOICE', message: 'Sesli sohbette değilsiniz.' });
          return;
        }
        if (peer.isListenOnly) {
          ack?.({ ok: false, code: 'LISTEN_ONLY', message: 'Dinleyici modundasınız.' });
          return;
        }
        if (
          activeVoiceSpeaker &&
          activeVoiceSpeaker.peerId !== socket.id &&
          voicePeers.has(activeVoiceSpeaker.peerId)
        ) {
          ack?.({
            ok: false,
            code: 'SPEAKER_BUSY',
            message: `${activeVoiceSpeaker.nickname} konuşuyor, susmasını bekle.`,
            speaker: activeVoiceSpeaker,
          });
          return;
        }

        activeVoiceSpeaker = { peerId: socket.id, nickname: peer.nickname };
        peer.isMuted = false;
        broadcastVoiceSpeaker();
        broadcastVoicePeers();
        ack?.({ ok: true, speaker: activeVoiceSpeaker });
      }
    );

    socket.on('voice:talk-stop', (_payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, undefined, ack)) return;
      const peer = voicePeers.get(socket.id);
      if (peer) {
        peer.isMuted = true;
      }
      if (activeVoiceSpeaker?.peerId === socket.id) {
        activeVoiceSpeaker = null;
        broadcastVoiceSpeaker();
      }
      broadcastVoicePeers();
      ack?.({ ok: true });
    });

    socket.on('voice:mute', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const peer = voicePeers.get(socket.id);
      if (!peer) {
        ack?.({ ok: false, code: 'NOT_IN_VOICE', message: 'Sesli sohbette değilsiniz.' });
        return;
      }
      const parsed = VoiceMuteSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA' });
        return;
      }
      if (!parsed.data.muted && !peer.isListenOnly) {
        if (
          activeVoiceSpeaker &&
          activeVoiceSpeaker.peerId !== socket.id &&
          voicePeers.has(activeVoiceSpeaker.peerId)
        ) {
          ack?.({
            ok: false,
            code: 'SPEAKER_BUSY',
            message: `${activeVoiceSpeaker.nickname} konuşuyor, susmasını bekle.`,
          });
          return;
        }
        activeVoiceSpeaker = { peerId: socket.id, nickname: peer.nickname };
        peer.isMuted = false;
        broadcastVoiceSpeaker();
      } else {
        peer.isMuted = true;
        if (activeVoiceSpeaker?.peerId === socket.id) {
          activeVoiceSpeaker = null;
          broadcastVoiceSpeaker();
        }
      }
      broadcastVoicePeers();
      ack?.({ ok: true });
    });

    socket.on('voice:mode', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      const peer = voicePeers.get(socket.id);
      if (!peer) {
        ack?.({ ok: false, code: 'NOT_IN_VOICE', message: 'Sesli sohbette değilsiniz.' });
        return;
      }
      const parsed = VoiceModeSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA' });
        return;
      }
      peer.isListenOnly = parsed.data.isListenOnly;
      peer.isMuted = true; // Sadece Bas-Konuş
      if (activeVoiceSpeaker?.peerId === socket.id) {
        activeVoiceSpeaker = null;
        broadcastVoiceSpeaker();
      }
      broadcastVoicePeers();
      ack?.({ ok: true });
    });

    socket.on('voice:relay-targets', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if (!voicePeers.has(socket.id)) {
        ack?.({ ok: false, code: 'NOT_IN_VOICE' });
        return;
      }
      const parsed = VoiceRelayTargetsSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA' });
        return;
      }
      const validTargets = new Set<string>();
      for (const pid of parsed.data.peerIds) {
        if (pid !== socket.id && voicePeers.has(pid)) {
          validTargets.add(pid);
        }
      }
      voiceRelayTargets.set(socket.id, validTargets);
      ack?.({ ok: true });
    });

    socket.on('voice:pcm', (pcmPayload: unknown) => {
      const peer = voicePeers.get(socket.id);
      if (!peer || peer.isListenOnly || peer.isMuted) return;
      if (activeVoiceSpeaker && activeVoiceSpeaker.peerId !== socket.id) return;

      let byteLen = 0;
      if (Buffer.isBuffer(pcmPayload)) {
        byteLen = pcmPayload.byteLength;
      } else if (pcmPayload instanceof ArrayBuffer) {
        byteLen = pcmPayload.byteLength;
      } else if (ArrayBuffer.isView(pcmPayload)) {
        byteLen = pcmPayload.byteLength;
      } else {
        return;
      }

      if (byteLen === 0 || byteLen > 4096) return;
      if (!voicePcmLimiter.allow(`voice-pcm:${socket.id}`)) return;

      const targets = voiceRelayTargets.get(socket.id);
      if (!targets || targets.size === 0) return;

      for (const targetPeerId of targets) {
        if (targetPeerId === socket.id || !voicePeers.has(targetPeerId)) continue;
        io.sockets.sockets.get(targetPeerId)?.emit('voice:pcm', {
          from: socket.id,
          pcm: pcmPayload,
        });
      }
    });

    socket.on('voice:signal', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!isPayloadWithinLimit(payload, MAX_VOICE_SIGNAL_BYTES)) {
        ack?.({ ok: false, code: 'PAYLOAD_TOO_LARGE' });
        return;
      }
      if (!voicePeers.has(socket.id)) {
        ack?.({ ok: false, code: 'NOT_IN_VOICE' });
        return;
      }
      if (!voiceSignalLimiter.allow(`voice-sig:${socket.id}`)) {
        ack?.({ ok: false, code: 'RATE_LIMITED' });
        return;
      }

      const parsed = VoiceSignalSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA' });
        return;
      }

      const targetPeerId = parsed.data.to;
      if (targetPeerId === socket.id || !voicePeers.has(targetPeerId)) {
        ack?.({ ok: false, code: 'PEER_NOT_FOUND' });
        return;
      }

      const targetSocket = io.sockets.sockets.get(targetPeerId);
      if (!targetSocket) {
        ack?.({ ok: false, code: 'PEER_NOT_FOUND' });
        return;
      }

      targetSocket.emit('voice:signal', {
        from: socket.id,
        ...parsed.data,
      });
      ack?.({ ok: true });
    });

    socket.on('voice:mod-kick', (payload: unknown, ack?: (res: ActionAck) => void) => {
      if (!guardEvent(socket, session, payload, ack)) return;
      if (!isSessionActiveMod(session)) {
        ack?.({ ok: false, code: 'UNAUTHORIZED', message: 'Bu işlem için moderatör yetkisi gereklidir.' });
        return;
      }
      const parsed = VoiceModKickSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ ok: false, code: 'INVALID_SCHEMA' });
        return;
      }
      const targetId = parsed.data.peerId;
      if (removeVoicePeer(targetId)) {
        io.sockets.sockets.get(targetId)?.emit('voice:kicked', {
          reason: 'Yayıncı tarafından sesli sohbetten çıkarıldınız.',
        });
      }
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      removeVoicePeer(socket.id);
      const current = sessions.get(socket.id);
      sessions.delete(socket.id);
      if (current) {
        if (current.countedInIpTracker) {
          ipTracker.release(current.ipHash);
        }
        if (current.playerId) {
          const stillConnected = Array.from(sessions.values()).some(
            (s) => s.playerId === current.playerId
          );
          if (!stillConnected) {
            room.setPlayerConnected(current.playerId, false);
          }
        }
      }
    });
  });

  // Unused import guard cleanup
  void cookie;

  return {
    broadcastState,
    handleRoomClosed,
    broadcastChatCleared,
    broadcastChatDeleted,
    notifyAdmitted,
    disconnectRemoved,
    disconnectBanned,
  };
}
