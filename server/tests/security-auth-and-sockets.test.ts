import { afterEach, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import type { ActionAck, ChatMessagePublic, RoomPublicState, VoicePeerPublic } from '@yilbasi/shared';
import { loadEnvConfig } from '../src/config/env.js';
import { createServerApp } from '../src/index.js';
import { signModeratorToken, verifyModeratorPin, verifyModeratorToken } from '../src/security/auth.js';

describe('Yetkilendirme, Brute-Force, Bot ve Socket Güvenlik Testleri', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      if (fn) await fn();
    }
  });

  async function bootTestServer(
    maxConn = 5,
    entryPinOpts: { entryPin?: string; entryPinEnabled?: boolean; roomActive?: boolean } = {
      entryPinEnabled: false,
      roomActive: true,
    }
  ) {
    const srv = await createServerApp({
      port: 0,
      host: '127.0.0.1',
      nodeEnv: 'test',
      moderatorPin: 'TestPin2027!Strong',
      jwtSecret: 'test-jwt-secret-must-be-long-enough-123456',
      allowedOrigins: ['*'],
      maxConnectionsPerIp: maxConn,
      sqlitePath: ':memory:',
      trustProxy: false,
      roomActive: true,
      ...entryPinOpts,
    });
    const address = await srv.app.listen({ port: 0, host: '127.0.0.1' });
    cleanups.push(srv.shutdown);
    return { ...srv, baseUrl: address };
  }

  function connectSocket(baseUrl: string, extraAuth?: Record<string, unknown>): Promise<Socket> {
    return new Promise((resolve, reject) => {
      const s = ioClient(baseUrl, {
        transports: ['websocket'],
        forceNew: true,
        auth: extraAuth,
      });
      s.on('connect', () => resolve(s));
      s.on('connect_error', (err) => reject(err));
    });
  }

  it('Sabit zamanlı PIN doğrulaması ve imzalı JWT token çalışır', () => {
    expect(verifyModeratorPin('TestPin2027!Strong', 'TestPin2027!Strong')).toBe(true);
    expect(verifyModeratorPin('WrongPin', 'TestPin2027!Strong')).toBe(false);

    const token = signModeratorToken('mod-1', 'iphash1', 'secret-key-long-123456', 60_000);
    const verified = verifyModeratorToken(token, 'secret-key-long-123456');
    expect(verified?.role).toBe('moderator');
    expect(verified?.sid).toBe('mod-1');

    // İmzası bozulmuş token reddedilir
    expect(verifyModeratorToken(token + 'x', 'secret-key-long-123456')).toBeNull();
  });

  it('Yetkisiz kullanıcı moderatör aksiyonu çalıştıramaz ve isMod spoofing reddedilir', async () => {
    const { baseUrl } = await bootTestServer();
    const socket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      socket.disconnect();
    });

    // 1) Zod .strict() ekstra isMod: true alanını reddetmeli
    const spoofAck = await new Promise<ActionAck>((resolve) => {
      socket.emit(
        'player:join',
        {
          nickname: 'TrolUser',
          deviceId: 'device-12345678',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
          isMod: true,
        },
        resolve
      );
    });
    expect(spoofAck.ok).toBe(false);
    expect(spoofAck.code).toBe('INVALID_SCHEMA');

    // 2) Normal oyuncu girişi yap, ardından yetkisiz mod aksiyonlarını dene
    const joinAck = await new Promise<ActionAck>((resolve) => {
      socket.emit(
        'player:join',
        {
          nickname: 'NormalOyuncu',
          deviceId: 'device-12345678',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(joinAck.ok).toBe(true);

    const unauthStart = await new Promise<ActionAck>((resolve) => {
      socket.emit('mod:start-game', { gameId: 'manifest-arena' }, resolve);
    });
    expect(unauthStart.ok).toBe(false);
    expect(unauthStart.code).toBe('UNAUTHORIZED');

    const unauthPanic = await new Promise<ActionAck>((resolve) => {
      socket.emit('mod:action', { kind: 'panic-clear' }, resolve);
    });
    expect(unauthPanic.ok).toBe(false);
    expect(unauthPanic.code).toBe('UNAUTHORIZED');
  });

  it('Varsayılan olarak PIN deneme limiti kapalıdır; açıldığında 5 hatalı denemede IP kilitlenir', async () => {
    const { baseUrl, room } = await bootTestServer();

    // Varsayılan durumda 6 hatalı deneme bile kilitlememeli
    for (let i = 1; i <= 6; i++) {
      const res = await fetch(`${baseUrl}/api/mod/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: 'wrong-pin-attempt' }),
      });
      expect(res.status).toBe(401);
      const body = (await res.json()) as { message?: string };
      expect(body.message).toBe('Hatalı moderatör PIN kodu.');
    }

    // Güvenlik panelinden bruteForceEnabled açıldığında 5 denemede kilitlenmeli
    room.handleModAction(
      {
        kind: 'update-security-settings',
        settings: { bruteForceEnabled: true, bruteForceMaxAttempts: 5, bruteForceLockMinutes: 15 },
      },
      'mod-test'
    );

    for (let i = 1; i <= 4; i++) {
      const res = await fetch(`${baseUrl}/api/mod/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: 'wrong-pin-attempt' }),
      });
      expect(res.status).toBe(401);
    }

    const fifth = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'wrong-pin-attempt' }),
    });
    expect(fifth.status).toBe(429);
    const body = (await fifth.json()) as { code?: string; retryAfterSeconds?: number };
    expect(body.code).toBe('LOCKED');
    expect((body.retryAfterSeconds ?? 0) > 800).toBe(true);

    // Kilitliyken doğru PIN ile bile giriş yapılamamalı
    const lockedAttempt = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    expect(lockedAttempt.status).toBe(429);
  });

  it('Honeypot alanı doluysa bot girişi reddedilir ve 4KB üzeri paket engellenir', async () => {
    const { baseUrl } = await bootTestServer();
    const socket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      socket.disconnect();
    });

    const botAck = await new Promise<ActionAck>((resolve) => {
      socket.emit(
        'player:join',
        {
          nickname: 'BotUser',
          deviceId: 'device-bot-1234',
          honeypot: 'http://spam-bot.com',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(botAck.ok).toBe(false);
    expect(botAck.code).toBe('BOT_GUARD');

    // Paket boyutu > 4096 bayt engellenir (4KB limit)
    const oversizedAck = await new Promise<ActionAck>((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, code: 'TRANSPORT_DROPPED' }), 400);
      socket.emit(
        'player:join',
        {
          nickname: 'Normal',
          deviceId: 'device-12345678',
          honeypot: 'x'.repeat(5000),
          formOpenedAt: Date.now() - 2000,
        },
        (ack: ActionAck) => {
          clearTimeout(timer);
          resolve(ack);
        }
      );
    });
    expect(oversizedAck.ok).toBe(false);
  });

  it('Moderatör girişi sonrası Panik Butonu ve Kick-Ban çalışır', async () => {
    const { baseUrl } = await bootTestServer();

    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    expect(loginRes.status).toBe(200);
    const loginJson = (await loginRes.json()) as { token: string };

    const modSocket = await connectSocket(baseUrl, { modToken: loginJson.token });
    const playerSocket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      modSocket.disconnect();
      playerSocket.disconnect();
    });

    const pJoin = await new Promise<ActionAck>((resolve) => {
      playerSocket.emit(
        'player:join',
        {
          nickname: 'Deneme',
          deviceId: 'device-player-999',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(pJoin.ok).toBe(true);

    // Moderatör oyunu başlatır
    const startAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:start-game', { gameId: 'manifest-arena', category: 'mixed' }, resolve);
    });
    expect(startAck.ok).toBe(true);

    // Panik butonu odayı güvenli bekleme ekranına alır
    const statePromise = new Promise<RoomPublicState>((resolve) => {
      const handler = (st: RoomPublicState) => {
        if (st.roomPhase === 'safe-waiting') {
          playerSocket.off('room:state', handler);
          resolve(st);
        }
      };
      playerSocket.on('room:state', handler);
    });

    const panicAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:action', { kind: 'panic-clear' }, resolve);
    });
    expect(panicAck.ok).toBe(true);
    const safeState = await statePromise;
    expect(safeState.roomPhase).toBe('safe-waiting');
    expect(safeState.activeGame).toBeNull();
  });

  it('HTTP güvenlik başlıkları, IP bağlantı sınırı ve Socket rate-limiter çalışır', async () => {
    const { baseUrl } = await bootTestServer(2);

    // 1) HTTP Güvenlik Başlıkları kontrolü
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('x-frame-options')).toBe('DENY');
    expect(healthRes.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");

    // 2) IP başına eşzamanlı bağlantı limiti (test için max=2)
    const s1 = await connectSocket(baseUrl);
    const s2 = await connectSocket(baseUrl);
    cleanups.push(async () => {
      s1.disconnect();
      s2.disconnect();
    });

    await expect(connectSocket(baseUrl)).rejects.toThrow(/IP_CONNECTION_LIMIT/);

    // 3) Token bucket rate-limit (8/sn) aşımı -> uyarı ve ardından disconnect
    const warningPromise = new Promise<boolean>((resolve) => {
      s1.on('rate_limit_warning', () => resolve(true));
    });
    const bannedPromise = new Promise<boolean>((resolve) => {
      s1.on('player:banned', () => resolve(true));
    });

    for (let i = 0; i < 14; i++) {
      s1.emit('player:return-from-afk', { confirm: true });
    }

    expect(await warningPromise).toBe(true);
    expect(await bannedPromise).toBe(true);
  });

  it('player:peek-session oturumu otomatik bağlamadan doğrular ve player:leave rumuzu serbest bırakır', async () => {
    const { baseUrl } = await bootTestServer();
    const s1 = await connectSocket(baseUrl);
    const s2 = await connectSocket(baseUrl);
    cleanups.push(async () => {
      s1.disconnect();
      s2.disconnect();
    });

    const joinAck = await new Promise<ActionAck>((resolve) => {
      s1.emit(
        'player:join',
        {
          nickname: 'EceTest',
          deviceId: 'device-peek-1234',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(joinAck.ok).toBe(true);
    expect(joinAck.reconnectToken).toBeTruthy();

    // Yeni soket peek-session çağırdığında otomatik olarak odaya girmemeli
    const peekAck = await new Promise<ActionAck>((resolve) => {
      s2.emit(
        'player:peek-session',
        {
          reconnectToken: joinAck.reconnectToken,
          deviceId: 'device-peek-1234',
        },
        resolve
      );
    });
    expect(peekAck.ok).toBe(true);
    expect(peekAck.nickname).toBe('EceTest');

    const notJoinedAction = await new Promise<ActionAck>((resolve) => {
      s2.emit('player:return-from-afk', { confirm: true }, resolve);
    });
    expect(notJoinedAction.ok).toBe(false);

    // player:leave sonrası lobideki kaydı silinir ve aynı rumuz tekrar alınabilir
    const leaveAck = await new Promise<ActionAck>((resolve) => {
      s1.emit('player:leave', {}, resolve);
    });
    expect(leaveAck.ok).toBe(true);

    const rejoinSameNick = await new Promise<ActionAck>((resolve) => {
      s2.emit(
        'player:join',
        {
          nickname: 'EceTest',
          deviceId: 'device-peek-5678',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(rejoinSameNick.ok).toBe(true);
  });

  it('Moderatör kendini rate-limit veya aynı IP banı ile kilitlemez ve unban/güvenlik ayarları canlı çalışır', async () => {
    const { baseUrl } = await bootTestServer(2);

    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    expect(loginRes.status).toBe(200);
    const { token: modToken } = (await loginRes.json()) as { token: string };

    const modSocket = await connectSocket(baseUrl, { modToken });
    const playerSocket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      modSocket.disconnect();
      playerSocket.disconnect();
    });

    // IP limiti max=2 doluyken bile moderatör yeni sekme/bağlantı açabilir
    const extraModSocket = await connectSocket(baseUrl, { modToken });
    cleanups.push(async () => {
      extraModSocket.disconnect();
    });

    // 1) Moderatör 20 kez hızlı aksiyon gönderse de rate-limit ban yemez
    let modGotBanned = false;
    modSocket.on('player:banned', () => {
      modGotBanned = true;
    });
    for (let i = 0; i < 20; i++) {
      const ack = await new Promise<ActionAck>((resolve) => {
        modSocket.emit('mod:action', { kind: 'panic-clear' }, resolve);
      });
      expect(ack.ok).toBe(true);
    }
    expect(modGotBanned).toBe(false);

    // 2) Aynı IP'deki (localhost) oyuncuyu banlayınca moderatörün kendi IP'si korunur (device-only downgrade)
    const pJoin = await new Promise<ActionAck>((resolve) => {
      playerSocket.emit(
        'player:join',
        {
          nickname: 'AyniAgTrol',
          deviceId: 'dev-same-ip-trol',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(pJoin.ok).toBe(true);

    const playerBannedEvent = new Promise<boolean>((resolve) => {
      playerSocket.on('player:banned', () => resolve(true));
    });

    const banAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit(
        'mod:action',
        {
          kind: 'kick-ban-player',
          playerId: pJoin.playerId!,
          scope: 'ip-and-device',
          durationMinutes: 15,
        },
        resolve
      );
    });
    expect(banAck.ok).toBe(true);
    expect(banAck.message).toContain('cihaz engeli');
    expect(await playerBannedEvent).toBe(true);
    expect(modGotBanned).toBe(false);

    // Aynı IP'deki başka bir temiz cihaz girebilmeli, engellenen cihaz ise reddedilmeli
    const cleanPeer = await connectSocket(baseUrl);
    cleanups.push(async () => {
      cleanPeer.disconnect();
    });
    const cleanJoin = await new Promise<ActionAck>((resolve) => {
      cleanPeer.emit(
        'player:join',
        {
          nickname: 'TemizMisafir',
          deviceId: 'dev-clean-guest-1',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(cleanJoin.ok).toBe(true);

    const bannedDeviceRetry = await new Promise<ActionAck>((resolve) => {
      cleanPeer.emit(
        'player:join',
        {
          nickname: 'EngelliTekrar',
          deviceId: 'dev-same-ip-trol',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(bannedDeviceRetry.ok).toBe(false);
    expect(bannedDeviceRetry.code).toBe('BANNED');

    // 3) Moderatör state içinde activeBans görür ve unban-record ile engeli kaldırır
    const modState = await new Promise<RoomPublicState>((resolve) => {
      modSocket.once('room:state', resolve);
      modSocket.emit('mod:action', { kind: 'back-to-lobby' });
    });
    expect(modState.mod?.activeBans.length).toBe(1);
    const banId = modState.mod!.activeBans[0]!.id;

    const unbanAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:action', { kind: 'unban-record', banId }, resolve);
    });
    expect(unbanAck.ok).toBe(true);

    const retryAfterUnban = await new Promise<ActionAck>((resolve) => {
      cleanPeer.emit(
        'player:join',
        {
          nickname: 'EngelliTekrar',
          deviceId: 'dev-same-ip-trol',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(retryAfterUnban.ok).toBe(true);

    // 4) Güvenlik ayarları panelinden IP bağlantı sınırı ve özel yasaklı kelime canlı güncellenir
    const secAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit(
        'mod:action',
        {
          kind: 'update-security-settings',
          settings: {
            maxConnectionsPerIp: 15,
            customBlockedWords: ['spoilerkelime'],
          },
        },
        resolve
      );
    });
    expect(secAck.ok).toBe(true);

    const blockedWordJoin = await new Promise<ActionAck>((resolve) => {
      cleanPeer.emit(
        'player:join',
        {
          nickname: 'SpoilerKelime',
          deviceId: 'dev-spoiler-1234',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(blockedWordJoin.ok).toBe(false);
    expect(blockedWordJoin.code).toBe('INVALID_NICKNAME');
  });

  it('Production modunda 4 haneli PIN (1234) kabul edilir ve panelden PIN güncellenebilir', async () => {
    const prodCfg = loadEnvConfig({
      NODE_ENV: 'production',
      MODERATOR_PIN: '1234',
      JWT_SECRET: 'super-strong-production-jwt-secret-key-32-chars',
    });
    expect(prodCfg.moderatorPin).toBe('1234');
    expect(prodCfg.trustProxy).toBe(true);

    const { baseUrl } = await bootTestServer();
    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    const { token } = (await loginRes.json()) as { token: string };
    const modSocket = await connectSocket(baseUrl, { modToken: token });
    cleanups.push(async () => {
      modSocket.disconnect();
    });

    const changeAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:action', { kind: 'change-moderator-pin', newPin: '1234' }, resolve);
    });
    expect(changeAck.ok).toBe(true);

    const newLoginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '1234' }),
    });
    expect(newLoginRes.status).toBe(200);
  });

  it('Canlı sohbet içerik güvenliği, moderatör temizleme ve Permissions-Policy başlığı çalışır', async () => {
    const { baseUrl } = await bootTestServer(10);

    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.headers.get('permissions-policy')).toContain('microphone=(self)');

    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    const { token } = (await loginRes.json()) as { token: string };

    const modSocket = await connectSocket(baseUrl, { modToken: token });
    const p1 = await connectSocket(baseUrl);
    const p2 = await connectSocket(baseUrl);
    const outsider = await connectSocket(baseUrl);
    cleanups.push(async () => {
      modSocket.disconnect();
      p1.disconnect();
      p2.disconnect();
      outsider.disconnect();
    });

    // Odaya katılmadan chat gönderilemez
    const unjoinedChat = await new Promise<ActionAck>((resolve) => {
      outsider.emit('chat:send', { text: 'Selam' }, resolve);
    });
    expect(unjoinedChat.ok).toBe(false);
    expect(unjoinedChat.code).toBe('NOT_JOINED');

    // İki oyuncu katılır
    for (const [sock, nick, dev] of [
      [p1, 'Ayse', 'dev-chat-1111'],
      [p2, 'Can', 'dev-chat-2222'],
    ] as const) {
      const ack = await new Promise<ActionAck>((resolve) => {
        sock.emit(
          'player:join',
          { nickname: nick, deviceId: dev, honeypot: '', formOpenedAt: Date.now() - 2000 },
          resolve
        );
      });
      expect(ack.ok).toBe(true);
    }

    // XSS / link spam engellenir
    const xssChat = await new Promise<ActionAck>((resolve) => {
      p1.emit('chat:send', { text: '<script>alert(1)</script>' }, resolve);
    });
    expect(xssChat.ok).toBe(false);
    expect(xssChat.code).toBe('CONTENT_BLOCKED');

    // Geçerli mesaj katılımcılara gider, outsider'a gitmez
    let outsiderGotChat = false;
    outsider.on('chat:message', () => {
      outsiderGotChat = true;
    });

    const receivedPromise = new Promise<ChatMessagePublic>((resolve) => {
      p2.once('chat:message', resolve);
    });
    const sendAck = await new Promise<ActionAck>((resolve) => {
      p1.emit('chat:send', { text: 'Mutlu yıllar herkese!' }, resolve);
    });
    expect(sendAck.ok).toBe(true);

    const received = await receivedPromise;
    expect(received.nickname).toBe('Ayse');
    expect(received.text).toBe('Mutlu yıllar herkese!');
    expect(outsiderGotChat).toBe(false);

    // Moderatör sohbeti temizleyebilir
    const clearedPromise = new Promise<void>((resolve) => {
      p2.once('chat:cleared', () => resolve());
    });
    const clearAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:action', { kind: 'clear-chat' }, resolve);
    });
    expect(clearAck.ok).toBe(true);
    await clearedPromise;
  });

  it('İsteğe bağlı sesli iletişim sinyalleşmesi (katılım, büyük SDP, susturma ve ayrılma) çalışır', async () => {
    const { baseUrl } = await bootTestServer(10);

    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    const { token } = (await loginRes.json()) as { token: string };

    const modSocket = await connectSocket(baseUrl, { modToken: token });
    const p1 = await connectSocket(baseUrl);
    const p2 = await connectSocket(baseUrl);
    cleanups.push(async () => {
      modSocket.disconnect();
      p1.disconnect();
      p2.disconnect();
    });

    for (const [sock, nick, dev] of [
      [p1, 'Deniz', 'dev-voice-1111'],
      [p2, 'Ege', 'dev-voice-2222'],
    ] as const) {
      const ack = await new Promise<ActionAck>((resolve) => {
        sock.emit(
          'player:join',
          { nickname: nick, deviceId: dev, honeypot: '', formOpenedAt: Date.now() - 2000 },
          resolve
        );
      });
      expect(ack.ok).toBe(true);
    }

    const join1 = await new Promise<ActionAck & { selfPeerId?: string; peers?: VoicePeerPublic[] }>(
      (resolve) => {
        p1.emit('voice:join', { listenOnly: false, muted: false }, resolve);
      }
    );
    expect(join1.ok).toBe(true);
    expect(join1.selfPeerId).toBeTruthy();
    expect(join1.peers).toHaveLength(0);

    const join2 = await new Promise<ActionAck & { selfPeerId?: string; peers?: VoicePeerPublic[] }>(
      (resolve) => {
        p2.emit('voice:join', { listenOnly: true, muted: true }, resolve);
      }
    );
    expect(join2.ok).toBe(true);
    expect(join2.peers).toHaveLength(1);
    expect(join2.peers?.[0]?.nickname).toBe('Deniz');

    // 4KB üzeri (gerçekçi 5KB) WebRTC SDP teklifi sorunsuz iletilir
    const largeSdp = `v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\n${'a=fmtp:111 minptime=10;useinbandfec=1\r\n'.repeat(130)}`;
    expect(Buffer.byteLength(largeSdp, 'utf8')).toBeGreaterThan(4500);

    const offerPromise = new Promise<{ from: string; kind: string; sdp: { sdp: string } }>(
      (resolve) => {
        p1.once('voice:signal', resolve);
      }
    );
    const sigAck = await new Promise<ActionAck>((resolve) => {
      p2.emit(
        'voice:signal',
        {
          kind: 'offer',
          to: join1.selfPeerId!,
          sdp: { type: 'offer', sdp: largeSdp },
        },
        resolve
      );
    });
    expect(sigAck.ok).toBe(true);
    const receivedOffer = await offerPromise;
    expect(receivedOffer.from).toBe(join2.selfPeerId);
    expect(receivedOffer.kind).toBe('offer');
    expect(receivedOffer.sdp.sdp).toBe(largeSdp);

    // Dinleyiciden mikrofona geçiş (voice:mode) ve PCM ses aktarma fallback'i (voice:relay-targets + voice:pcm) çalışır
    const modeAck = await new Promise<ActionAck>((resolve) => {
      p2.emit('voice:mode', { isListenOnly: false, isMuted: false }, resolve);
    });
    expect(modeAck.ok).toBe(true);

    const relayAck = await new Promise<ActionAck>((resolve) => {
      p1.emit('voice:relay-targets', { peerIds: [join2.selfPeerId!] }, resolve);
    });
    expect(relayAck.ok).toBe(true);

    // Bas-Konuş tek konuşmacı kilidi: p1 söz alınca p2 aynı anda basamaz
    const talk1Ack = await new Promise<ActionAck>((resolve) => {
      p1.emit('voice:talk-start', {}, resolve);
    });
    expect(talk1Ack.ok).toBe(true);

    const talk2BlockedAck = await new Promise<ActionAck>((resolve) => {
      p2.emit('voice:talk-start', {}, resolve);
    });
    expect(talk2BlockedAck.ok).toBe(false);
    expect(talk2BlockedAck.code).toBe('SPEAKER_BUSY');

    const pcmPromise = new Promise<{ from: string; pcm: Buffer | ArrayBuffer }>((resolve) => {
      p2.once('voice:pcm', resolve);
    });
    const pcmSample = new Int16Array([1000, -1000, 500, -500]);
    p1.emit('voice:pcm', Buffer.from(pcmSample.buffer));
    const receivedPcm = await pcmPromise;
    expect(receivedPcm.from).toBe(join1.selfPeerId);
    expect(Buffer.from(receivedPcm.pcm as Buffer).byteLength).toBe(8);

    const talk1StopAck = await new Promise<ActionAck>((resolve) => {
      p1.emit('voice:talk-stop', {}, resolve);
    });
    expect(talk1StopAck.ok).toBe(true);

    // Moderatör sesli katılımcıyı çıkarabilir
    const kickedPromise = new Promise<{ reason?: string }>((resolve) => {
      p2.once('voice:kicked', resolve);
    });
    const kickAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('voice:mod-kick', { peerId: join2.selfPeerId! }, resolve);
    });
    expect(kickAck.ok).toBe(true);
    const kicked = await kickedPromise;
    expect(kicked.reason).toBeTruthy();

    const leaveAck = await new Promise<ActionAck>((resolve) => {
      p1.emit('voice:leave', {}, resolve);
    });
    expect(leaveAck.ok).toBe(true);
  });

  it('İzleyici giriş PIN kodu yalnızca DM ile PIN alanların girmesini sağlar ve yönetici panelinden değiştirilebilir', async () => {
    const { baseUrl } = await bootTestServer(10, {
      entryPin: 'ECE2027',
      entryPinEnabled: true,
    });

    const viewer = ioClient(baseUrl, { transports: ['websocket'], forceNew: true });
    const viewerStatePromise = new Promise<RoomPublicState>((resolve) => {
      viewer.once('room:state', resolve);
    });
    await new Promise<void>((resolve, reject) => {
      viewer.on('connect', () => resolve());
      viewer.on('connect_error', reject);
    });
    cleanups.push(async () => {
      viewer.disconnect();
    });

    // İzleyici room:state içinde gerçek PIN'i göremez, sadece entryPinRequired: true görür
    const viewerState = await viewerStatePromise;
    expect(viewerState.entryPinRequired).toBe(true);
    expect(viewerState.mod).toBeUndefined();

    // PIN olmadan giriş reddedilir
    const noPinAck = await new Promise<ActionAck>((resolve) => {
      viewer.emit(
        'player:join',
        {
          nickname: 'Ali',
          deviceId: 'device-pin-1111',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(noPinAck.ok).toBe(false);
    expect(noPinAck.code).toBe('INVALID_ENTRY_PIN');

    // Yanlış PIN reddedilir
    const wrongPinAck = await new Promise<ActionAck>((resolve) => {
      viewer.emit(
        'player:join',
        {
          nickname: 'Ali',
          entryPin: 'YANLIS',
          deviceId: 'device-pin-1111',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(wrongPinAck.ok).toBe(false);
    expect(wrongPinAck.code).toBe('INVALID_ENTRY_PIN');

    // Doğru PIN (boşluk ve küçük harf toleranslı) kabul edilir
    const validPinAck = await new Promise<ActionAck>((resolve) => {
      viewer.emit(
        'player:join',
        {
          nickname: 'Ali',
          entryPin: ' ece2027 ',
          deviceId: 'device-pin-1111',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(validPinAck.ok).toBe(true);

    // Moderatör girişi yapıp yeni giriş PIN'i belirle
    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    const loginJson = (await loginRes.json()) as { ok: boolean; token?: string };
    expect(loginJson.ok).toBe(true);

    const modSocket = ioClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      auth: { modToken: loginJson.token },
    });
    const modStatePromise = new Promise<RoomPublicState>((resolve) => {
      modSocket.once('room:state', resolve);
    });
    await new Promise<void>((resolve, reject) => {
      modSocket.on('connect', () => resolve());
      modSocket.on('connect_error', reject);
    });
    cleanups.push(async () => {
      modSocket.disconnect();
    });

    const modState = await modStatePromise;
    expect(modState.mod?.entryPin).toBe('ECE2027');
    expect(modState.mod?.entryPinEnabled).toBe(true);

    // Moderatör kendi odasına giriş PIN'i olmadan da katılabilir
    const modJoinAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit(
        'player:join',
        {
          nickname: 'Ece',
          deviceId: 'device-mod-9999',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(modJoinAck.ok).toBe(true);

    // Moderatör yeni giriş PIN'i oluşturur
    const updatePinAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit(
        'mod:action',
        { kind: 'set-entry-pin', entryPin: 'YILBASI99' },
        resolve
      );
    });
    expect(updatePinAck.ok).toBe(true);

    const viewer2 = await connectSocket(baseUrl);
    cleanups.push(async () => {
      viewer2.disconnect();
    });

    // Eski PIN artık reddedilir
    const oldPinAck = await new Promise<ActionAck>((resolve) => {
      viewer2.emit(
        'player:join',
        {
          nickname: 'Ayse',
          entryPin: 'ECE2027',
          deviceId: 'device-pin-2222',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(oldPinAck.ok).toBe(false);
    expect(oldPinAck.code).toBe('INVALID_ENTRY_PIN');

    // Yeni PIN kabul edilir
    const newPinAck = await new Promise<ActionAck>((resolve) => {
      viewer2.emit(
        'player:join',
        {
          nickname: 'Ayse',
          entryPin: 'YILBASI99',
          deviceId: 'device-pin-2222',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(newPinAck.ok).toBe(true);

    // Moderatör PIN zorunluluğunu kapatabilir
    const disableAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit(
        'mod:action',
        { kind: 'set-entry-pin', enabled: false },
        resolve
      );
    });
    expect(disableAck.ok).toBe(true);

    const viewer3 = await connectSocket(baseUrl);
    cleanups.push(async () => {
      viewer3.disconnect();
    });
    const openJoinAck = await new Promise<ActionAck>((resolve) => {
      viewer3.emit(
        'player:join',
        {
          nickname: 'Mehmet',
          deviceId: 'device-pin-3333',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(openJoinAck.ok).toBe(true);
  });

  it('Oyun yokken sıradan kullanıcı giremez; Ece + ecekilic34 ile mod açılır, oyun/PIN kurar ve mod ibareleri gizlenir', async () => {
    const { baseUrl } = await bootTestServer(5, {
      roomActive: false,
      entryPinEnabled: true,
      entryPin: '1111',
    });

    const userSocket = await connectSocket(baseUrl);
    const eceSocket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      userSocket.disconnect();
      eceSocket.disconnect();
    });

    let lastUserState: RoomPublicState | null = null;
    userSocket.on('room:state', (st: RoomPublicState) => {
      lastUserState = st;
    });

    // 1) Oyun yokken sıradan kullanıcı giremez
    const blockedJoin = await new Promise<ActionAck>((resolve) => {
      userSocket.emit(
        'player:join',
        {
          nickname: 'Deniz',
          entryPin: '1111',
          deviceId: 'device-user-no-room',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(blockedJoin.ok).toBe(false);
    expect(blockedJoin.code).toBe('NO_ACTIVE_ROOM');

    // 2) Ece + ecekilic34 sıradan giriş formundan girdiğinde yönetici modu aktif olur
    let lastEceState: RoomPublicState | null = null;
    eceSocket.on('room:state', (st: RoomPublicState) => {
      lastEceState = st;
    });

    const eceAck = await new Promise<ActionAck>((resolve) => {
      eceSocket.emit(
        'player:join',
        {
          nickname: 'Ece',
          entryPin: 'ecekilic34',
          deviceId: 'device-ece-stealth',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(eceAck.ok).toBe(true);
    expect(eceAck.modToken).toBeTruthy();
    expect((lastEceState as RoomPublicState | null)?.mod?.authenticated).toBe(true);
    expect((lastEceState as RoomPublicState | null)?.roomActive).toBe(false);

    // 3) Mod yeni oyun kurar ve PIN oluşturur
    const createAck = await new Promise<ActionAck>((resolve) => {
      eceSocket.emit(
        'mod:action',
        { kind: 'create-room', entryPin: '7788' },
        resolve
      );
    });
    expect(createAck.ok).toBe(true);

    // 4) Sıradan kullanıcı yeni PIN ile katılabilir ama moderatör ibaresi görmez
    const userJoinAck = await new Promise<ActionAck>((resolve) => {
      userSocket.emit(
        'player:join',
        {
          nickname: 'Deniz',
          entryPin: '7788',
          deviceId: 'device-user-no-room',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(userJoinAck.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 30));
    const userView = lastUserState as RoomPublicState | null;
    expect(userView?.roomActive).toBe(true);
    expect(userView?.mod).toBeUndefined();
    expect(userView?.players.every((p) => p.isModeratorPlayer === false)).toBe(true);
    expect(userView?.overallLeaderboard.every((e) => e.isModeratorPlayer === false)).toBe(true);

    // Sohbet mesajında da moderatör rozeti sıradan kullanıcıya gizli olmalı
    const chatPromise = new Promise<ChatMessagePublic>((resolve) => {
      userSocket.once('chat:message', resolve);
    });
    await new Promise<ActionAck>((resolve) => {
      eceSocket.emit('chat:send', { text: 'Hoş geldiniz!' }, resolve);
    });
    const chatMsg = await chatPromise;
    expect(chatMsg.isModerator).toBe(false);

    // 5) Mod odayı kapattığında roomActive false olur ve sıradan kullanıcı tekrar giremez
    const closeAck = await new Promise<ActionAck>((resolve) => {
      eceSocket.emit('mod:action', { kind: 'close-room' }, resolve);
    });
    expect(closeAck.ok).toBe(true);

    await new Promise((r) => setTimeout(r, 30));
    expect((lastUserState as RoomPublicState | null)?.roomActive).toBe(false);
    expect((lastUserState as RoomPublicState | null)?.me).toBeNull();

    const rejoinAfterClose = await new Promise<ActionAck>((resolve) => {
      userSocket.emit(
        'player:join',
        {
          nickname: 'Deniz',
          entryPin: '7788',
          deviceId: 'device-user-no-room',
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(rejoinAfterClose.ok).toBe(false);
    expect(rejoinAfterClose.code).toBe('NO_ACTIVE_ROOM');

    // 6) Mod mod:logout ile çıkış yaptığında mod yetkisi ve oyuncu oturumu sıfırlanır
    const logoutAck = await new Promise<ActionAck>((resolve) => {
      eceSocket.emit('mod:logout', {}, resolve);
    });
    expect(logoutAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 30));
    expect((lastEceState as RoomPublicState | null)?.mod).toBeUndefined();
    expect((lastEceState as RoomPublicState | null)?.me).toBeNull();

    const modAfterLogout = await new Promise<ActionAck>((resolve) => {
      eceSocket.emit('mod:action', { kind: 'create-room', entryPin: '9999' }, resolve);
    });
    expect(modAfterLogout.ok).toBe(false);
    expect(modAfterLogout.code).toBe('UNAUTHORIZED');
  });

  it('Kullanıcı kendi profil fotoğrafını yükleyip odaya katılabilir ve güncelleyebilir', async () => {
    const { baseUrl } = await bootTestServer();

    // 1) Geçersiz görsel reddedilir
    const badRes = await fetch(`${baseUrl}/api/avatar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: 'data:text/plain;base64,SGVsbG8=' }),
    });
    expect(badRes.status).toBe(400);

    // 2) Sahte magic-byte içeren sahte PNG reddedilir
    const fakePng = await fetch(`${baseUrl}/api/avatar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: `data:image/png;base64,${Buffer.from('not-a-real-png-header').toString('base64')}`,
      }),
    });
    expect(fakePng.status).toBe(400);

    // 3) Geçerli minimal PNG yüklenir ve GET /api/avatar/:id ile servis edilir
    const minimalPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const okRes = await fetch(`${baseUrl}/api/avatar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl: `data:image/png;base64,${minimalPng.toString('base64')}`,
      }),
    });
    expect(okRes.status).toBe(200);
    const uploaded = (await okRes.json()) as { ok: boolean; avatarId: string; avatarUrl: string };
    expect(uploaded.ok).toBe(true);
    expect(uploaded.avatarUrl).toBe(`/api/avatar/${uploaded.avatarId}`);

    const getRes = await fetch(`${baseUrl}${uploaded.avatarUrl}`);
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('content-type')).toContain('image/png');

    // 4) Oyuncu avatarId ile katılır ve room:state içinde avatarUrl yayınlanır
    const socket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      socket.disconnect();
    });

    let lastState: RoomPublicState | null = null;
    socket.on('room:state', (st: RoomPublicState) => {
      lastState = st;
    });

    const joinAck = await new Promise<ActionAck>((resolve) => {
      socket.emit(
        'player:join',
        {
          nickname: 'FotoluOyuncu',
          deviceId: 'device-avatar-1234',
          avatarId: uploaded.avatarId,
          honeypot: '',
          formOpenedAt: Date.now() - 2000,
        },
        resolve
      );
    });
    expect(joinAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 30));

    expect((lastState as RoomPublicState | null)?.me?.avatarUrl).toBe(uploaded.avatarUrl);
    expect((lastState as RoomPublicState | null)?.players[0]?.avatarUrl).toBe(uploaded.avatarUrl);

    // 5) Oyuncu avatarını kaldırabilir
    const clearAck = await new Promise<ActionAck>((resolve) => {
      socket.emit('player:update-avatar', { avatarId: null }, resolve);
    });
    expect(clearAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 30));
    expect((lastState as RoomPublicState | null)?.me?.avatarUrl).toBeUndefined();
  });

  it('Moderatör bir kere giriş yaptıktan sonra player:join olmadan veya oda kapatılıp yenilense bile NOT_JOINED hatası almaz', async () => {
    const { baseUrl } = await bootTestServer();

    const loginRes = await fetch(`${baseUrl}/api/mod/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: 'TestPin2027!Strong' }),
    });
    expect(loginRes.status).toBe(200);
    const { token: modToken } = (await loginRes.json()) as { token: string };

    const modSocket = await connectSocket(baseUrl);
    cleanups.push(async () => {
      modSocket.disconnect();
    });

    let lastState: RoomPublicState | null = null;
    modSocket.on('room:state', (st: RoomPublicState) => {
      lastState = st;
    });

    // 1) Sadece mod:auth ile giriş yapan moderatör otomatik oyuncu kaydına sahip olur
    const authAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:auth', { token: modToken }, resolve);
    });
    expect(authAck.ok).toBe(true);
    expect(authAck.playerId).toBeTruthy();
    expect(authAck.reconnectToken).toBeTruthy();
    await new Promise((r) => setTimeout(r, 30));
    expect((lastState as RoomPublicState | null)?.me?.playerId).toBe(authAck.playerId);

    // 2) Oda açıp oyun başlattığında game:action NOT_JOINED hatası vermez
    const startGameAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:start-game', { gameId: 'manifest-arena' }, resolve);
    });
    expect(startGameAck.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 30));
    const roundId1 = (lastState as RoomPublicState | null)?.activeGame?.roundId;
    expect(roundId1).toBeTruthy();

    const actionAck1 = await new Promise<ActionAck>((resolve) => {
      modSocket.emit(
        'game:action',
        { kind: 'manifest-arena:answer', roundId: roundId1, optionIndex: 0 },
        resolve
      );
    });
    expect(actionAck1.ok).toBe(true);

    // 3) Oda kapatılıp (roomEpoch değişse bile) eski reconnectToken ile bağlanan moderatör oturumu kurtarılır
    const closeAck = await new Promise<ActionAck>((resolve) => {
      modSocket.emit('mod:action', { kind: 'close-room' }, resolve);
    });
    expect(closeAck.ok).toBe(true);

    const modSocket2 = await connectSocket(baseUrl, { modToken });
    cleanups.push(async () => {
      modSocket2.disconnect();
    });
    let lastState2: RoomPublicState | null = null;
    modSocket2.on('room:state', (st: RoomPublicState) => {
      lastState2 = st;
    });

    const staleReconAck = await new Promise<ActionAck>((resolve) => {
      modSocket2.emit(
        'player:reconnect',
        { reconnectToken: authAck.reconnectToken, deviceId: 'mod-device-reconnect' },
        resolve
      );
    });
    expect(staleReconAck.ok).toBe(true);
    expect(staleReconAck.playerId).toBe(authAck.playerId);

    const createAck = await new Promise<ActionAck>((resolve) => {
      modSocket2.emit('mod:action', { kind: 'create-room', entryPin: '2027' }, resolve);
    });
    expect(createAck.ok).toBe(true);

    const startGameAck2 = await new Promise<ActionAck>((resolve) => {
      modSocket2.emit('mod:start-game', { gameId: 'manifest-arena' }, resolve);
    });
    expect(startGameAck2.ok).toBe(true);
    await new Promise((r) => setTimeout(r, 30));
    const roundId2 = (lastState2 as RoomPublicState | null)?.activeGame?.roundId;
    expect(roundId2).toBeTruthy();

    const actionAck2 = await new Promise<ActionAck>((resolve) => {
      modSocket2.emit(
        'game:action',
        { kind: 'manifest-arena:answer', roundId: roundId2, optionIndex: 1 },
        resolve
      );
    });
    expect(actionAck2.ok).toBe(true);
  });
});
