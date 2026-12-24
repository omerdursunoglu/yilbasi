import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { GAME_IDS, ModLoginHttpSchema, type SecuritySettings } from '@yilbasi/shared';
import type { AppConfig } from '../config/env.js';
import {
  hashIp,
  signModeratorToken,
  verifyModeratorPin,
  verifyModeratorToken,
} from '../security/auth.js';
import { ModBruteForceGuard, SlidingWindowLimiter } from '../security/rateLimit.js';
import type { AvatarStore } from '../persistence/avatarStore.js';
import { PersistenceStore } from '../persistence/sqlite.js';

export const MOD_COOKIE_NAME = 'yilbasi_mod_token';

function getModCookieOptions(req: FastifyRequest, config: AppConfig) {
  const isHttps =
    config.nodeEnv === 'production' &&
    (req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https');
  return {
    path: '/',
    httpOnly: true,
    sameSite: (isHttps ? 'none' : 'lax') as 'none' | 'lax',
    secure: isHttps,
  };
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

export function extractClientIp(
  req: FastifyRequest,
  options: { trustProxy?: boolean; isProd?: boolean } = {}
): string {
  const rawIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
  const shouldUseForwarded =
    options.trustProxy || (options.isProd && isPrivateOrLoopbackIp(rawIp));
  if (shouldUseForwarded) {
    const cfIp = req.headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim().length > 0) {
      return cfIp.trim();
    }
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.length > 0) {
      return xff.split(',')[0]!.trim();
    }
  }
  return rawIp;
}

export function extractModeratorTokenFromRequest(req: FastifyRequest): string | null {
  const cookieToken = req.cookies?.[MOD_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function registerHttpRoutes(
  app: FastifyInstance,
  deps: {
    config: AppConfig;
    store: PersistenceStore;
    avatarStore: AvatarStore;
    bruteForceGuard: ModBruteForceGuard;
    getSecuritySettings: () => SecuritySettings;
    getEffectiveModeratorPin: () => string;
    getTiktokLiveUrl?: () => string;
  }
): void {
  const {
    config,
    store,
    avatarStore,
    bruteForceGuard,
    getSecuritySettings,
    getEffectiveModeratorPin,
    getTiktokLiveUrl,
  } = deps;
  const httpLimiter = new SlidingWindowLimiter(30, 10_000);
  const tiktokLiveCache = new Map<
    string,
    { expiresAt: number; payload: Record<string, unknown> }
  >();

  app.get('/api/health', async () => {
    return {
      ok: true,
      serverTime: Date.now(),
      features: { chat: true, voice: true, games: GAME_IDS, practiceBots: true, onuSinglePile: true },
    };
  });

  app.get('/api/bootstrap', async (req) => {
    const ip = extractClientIp(req, {
      trustProxy: config.trustProxy,
      isProd: config.nodeEnv === 'production',
    });
    const ipHash = hashIp(ip, config.jwtSecret);
    const token = extractModeratorTokenFromRequest(req);
    const modSession = verifyModeratorToken(token, config.jwtSecret);
    const ban = modSession ? null : store.isBanned(ipHash);

    return {
      ok: true,
      serverTime: Date.now(),
      isModerator: Boolean(modSession),
      isBanned: Boolean(ban),
      banReason: ban?.reason ?? null,
      banExpiresAt: ban?.expiresAt ?? null,
    };
  });

  app.post('/api/mod/login', async (req, reply) => {
    const ip = extractClientIp(req, {
      trustProxy: config.trustProxy,
      isProd: config.nodeEnv === 'production',
    });
    const ipHash = hashIp(ip, config.jwtSecret);

    if (!httpLimiter.allow(`mod-login:${ipHash}`)) {
      return reply.status(429).send({
        ok: false,
        message: 'Çok fazla istek gönderildi. Lütfen kısa süre bekleyin.',
      });
    }

    const sec = getSecuritySettings();
    bruteForceGuard.configure({
      maxFailures: sec.bruteForceMaxAttempts,
      lockDurationMs: sec.bruteForceLockMinutes * 60_000,
    });

    if (sec.bruteForceEnabled) {
      const lockCheck = bruteForceGuard.checkLock(ipHash);
      if (lockCheck.locked) {
        return reply.status(429).send({
          ok: false,
          code: 'LOCKED',
          retryAfterSeconds: lockCheck.retryAfterSeconds,
          message: `Çok fazla hatalı PIN denemesi. ${Math.ceil(lockCheck.retryAfterSeconds / 60)} dakika kilitlendi.`,
        });
      }
    }

    const parsed = ModLoginHttpSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        ok: false,
        message: 'Geçersiz istek formatı.',
      });
    }

    const valid = verifyModeratorPin(parsed.data.pin, getEffectiveModeratorPin());
    if (!valid) {
      if (sec.bruteForceEnabled) {
        const failure = bruteForceGuard.recordFailure(ipHash);
        store.logAudit(ipHash, 'mod-login-failed', `remaining=${failure.remainingAttempts}`);
        if (failure.locked) {
          return reply.status(429).send({
            ok: false,
            code: 'LOCKED',
            retryAfterSeconds: failure.retryAfterSeconds,
            message: `${sec.bruteForceMaxAttempts} hatalı deneme nedeniyle IP adresi ${sec.bruteForceLockMinutes} dakika kilitlendi.`,
          });
        }
        return reply.status(401).send({
          ok: false,
          code: 'INVALID_PIN',
          remainingAttempts: failure.remainingAttempts,
          message: `Hatalı moderatör PIN kodu. Kalan deneme hakkı: ${failure.remainingAttempts}`,
        });
      }
      return reply.status(401).send({
        ok: false,
        code: 'INVALID_PIN',
        message: 'Hatalı moderatör PIN kodu.',
      });
    }

    bruteForceGuard.recordSuccess(ipHash);
    const sessionId = `mod-${crypto.randomUUID().slice(0, 8)}`;
    const token = signModeratorToken(sessionId, ipHash, config.jwtSecret);
    store.logAudit(sessionId, 'mod-login-success', `ipHash=${ipHash}`);

    reply.setCookie(MOD_COOKIE_NAME, token, {
      ...getModCookieOptions(req, config),
      maxAge: 12 * 60 * 60,
    });

    return reply.send({
      ok: true,
      token,
      sessionId,
    });
  });

  app.post('/api/mod/logout', async (req, reply) => {
    reply.clearCookie(MOD_COOKIE_NAME, getModCookieOptions(req, config));
    return { ok: true };
  });

  app.get('/api/mod/session', async (req, reply) => {
    const token = extractModeratorTokenFromRequest(req);
    const modSession = verifyModeratorToken(token, config.jwtSecret);
    if (!modSession) {
      return reply.status(401).send({ ok: false, authenticated: false });
    }
    return { ok: true, authenticated: true, sessionId: modSession.sid };
  });

  app.post('/api/avatar', { bodyLimit: 131_072 }, async (req, reply) => {
    const ip = extractClientIp(req, {
      trustProxy: config.trustProxy,
      isProd: config.nodeEnv === 'production',
    });
    const ipHash = hashIp(ip, config.jwtSecret);

    if (!httpLimiter.allow(`avatar-upload:${ipHash}`)) {
      return reply.status(429).send({
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Çok sık fotoğraf yükleme denemesi. Lütfen biraz bekleyin.',
      });
    }

    const body = req.body as { dataUrl?: unknown } | null;
    if (!body || typeof body.dataUrl !== 'string') {
      return reply.status(400).send({
        ok: false,
        code: 'INVALID_PAYLOAD',
        message: 'Geçersiz görsel isteği.',
      });
    }

    const saved = avatarStore.saveFromDataUrl(body.dataUrl);
    if (!saved.ok) {
      return reply.status(400).send({
        ok: false,
        code: 'INVALID_IMAGE',
        message: saved.message,
      });
    }

    return reply.send({
      ok: true,
      avatarId: saved.entry.id,
      avatarUrl: `/api/avatar/${saved.entry.id}`,
    });
  });

  app.get('/api/avatar/:id', async (req, reply) => {
    const { id } = req.params as { id?: string };
    if (!id) {
      return reply.status(404).send({ ok: false });
    }
    const entry = avatarStore.get(id);
    if (!entry) {
      return reply.status(404).send({ ok: false });
    }
    return reply
      .type(entry.mime)
      .header('Cache-Control', 'public, max-age=86400')
      .send(entry.data);
  });

  app.get('/api/tiktok-live', async (req, reply) => {
    const sourceUrl = getTiktokLiveUrl?.() ?? 'https://www.tiktok.com/@batinsafak/live';
    const match = sourceUrl.match(/@([a-zA-Z0-9._]{2,32})/);
    const uniqueId = match?.[1] ?? 'batinsafak';

    const now = Date.now();
    const cached = tiktokLiveCache.get(uniqueId);
    if (cached && cached.expiresAt > now) {
      return reply.send(cached.payload);
    }

    try {
      const apiUrl = `https://www.tiktok.com/api-live/user/room/?aid=1988&uniqueId=${encodeURIComponent(uniqueId)}&sourceType=54`;
      const upstream = await fetch(apiUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (!upstream.ok) {
        return reply.status(502).send({
          ok: false,
          sourceUrl,
          uniqueId,
          isLive: false,
          message: 'TikTok yayın bilgisi alınamadı.',
        });
      }

      const json = (await upstream.json()) as {
        data?: {
          user?: { nickname?: string; uniqueId?: string; avatarThumb?: string };
          liveRoom?: {
            status?: number;
            title?: string;
            roomId?: string;
            streamData?: { pull_data?: { stream_data?: string } };
          };
        };
      };

      const user = json.data?.user;
      const liveRoom = json.data?.liveRoom;
      const isLive = liveRoom?.status === 2;

      const nonEmpty = (val: unknown): string | null =>
        typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;

      let hlsUrl: string | null = null;
      let audioOnlyHlsUrl: string | null = null;
      let flvUrl: string | null = null;

      const rawStreamData = liveRoom?.streamData?.pull_data?.stream_data;
      if (isLive && typeof rawStreamData === 'string') {
        try {
          const parsed = JSON.parse(rawStreamData) as {
            common?: { room_id?: string | number };
            data?: Record<string, { main?: { hls?: string; flv?: string } }>;
          };
          const q = parsed.data ?? {};
          const order = ['sd1', 'sd2', 'ld', 'hd', 'origin', ...Object.keys(q)];
          for (const key of order) {
            if (!hlsUrl) hlsUrl = nonEmpty(q[key]?.main?.hls);
            if (!flvUrl) flvUrl = nonEmpty(q[key]?.main?.flv);
          }
          audioOnlyHlsUrl = nonEmpty(q.ao?.main?.hls);

          const roomId = liveRoom?.roomId ?? (parsed.common?.room_id ? String(parsed.common.room_id) : null);
          if (!hlsUrl && roomId) {
            try {
              const wcRes = await fetch(
                `https://webcast.tiktok.com/webcast/room/info/?aid=1988&room_id=${encodeURIComponent(roomId)}`,
                {
                  headers: {
                    'User-Agent':
                      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    Accept: 'application/json',
                  },
                  signal: AbortSignal.timeout(4000),
                }
              );
              if (wcRes.ok) {
                const wcJson = (await wcRes.json()) as {
                  data?: {
                    stream_url?: {
                      hls_pull_url?: string;
                      flv_pull_url?: Record<string, string>;
                    };
                  };
                };
                hlsUrl = nonEmpty(wcJson.data?.stream_url?.hls_pull_url);
                if (!flvUrl && wcJson.data?.stream_url?.flv_pull_url) {
                  for (const val of Object.values(wcJson.data.stream_url.flv_pull_url)) {
                    flvUrl = nonEmpty(val);
                    if (flvUrl) break;
                  }
                }
              }
            } catch {
              // Webcast fallback opsiyonel
            }
          }
        } catch {
          hlsUrl = null;
        }
      }

      const payload = {
        ok: true,
        sourceUrl,
        uniqueId: user?.uniqueId ?? uniqueId,
        nickname: user?.nickname ?? uniqueId,
        avatar: user?.avatarThumb ?? null,
        title: liveRoom?.title ?? '',
        isLive: Boolean(isLive && (hlsUrl || audioOnlyHlsUrl || flvUrl)),
        hlsUrl,
        audioOnlyHlsUrl,
        flvUrl,
      };

      tiktokLiveCache.set(uniqueId, {
        expiresAt: now + (payload.isLive ? 12_000 : 4_000),
        payload,
      });

      return reply.send(payload);
    } catch {
      return reply.status(502).send({
        ok: false,
        sourceUrl,
        uniqueId,
        isLive: false,
        message: 'TikTok yayın sunucusuna ulaşılamadı.',
      });
    }
  });
}
