import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ModLoginHttpSchema, type SecuritySettings } from '@yilbasi/shared';
import type { AppConfig } from '../config/env.js';
import {
  hashIp,
  signModeratorToken,
  verifyModeratorPin,
  verifyModeratorToken,
} from '../security/auth.js';
import { ModBruteForceGuard, SlidingWindowLimiter } from '../security/rateLimit.js';
import { PersistenceStore } from '../persistence/sqlite.js';

export const MOD_COOKIE_NAME = 'yilbasi_mod_token';

export function extractClientIp(req: FastifyRequest): string {
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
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
    bruteForceGuard: ModBruteForceGuard;
    getSecuritySettings: () => SecuritySettings;
    getEffectiveModeratorPin: () => string;
  }
): void {
  const { config, store, bruteForceGuard, getSecuritySettings, getEffectiveModeratorPin } = deps;
  const httpLimiter = new SlidingWindowLimiter(30, 10_000);

  app.get('/api/health', async () => {
    return { ok: true, serverTime: Date.now() };
  });

  app.get('/api/bootstrap', async (req) => {
    const ip = extractClientIp(req);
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
    const ip = extractClientIp(req);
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

    const isHttps =
      config.nodeEnv === 'production' &&
      (req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https');
    reply.setCookie(MOD_COOKIE_NAME, token, {
      path: '/',
      httpOnly: true,
      sameSite: isHttps ? 'none' : 'lax',
      secure: isHttps,
      maxAge: 12 * 60 * 60,
    });

    return reply.send({
      ok: true,
      token,
      sessionId,
    });
  });

  app.post('/api/mod/logout', async (_req, reply) => {
    reply.clearCookie(MOD_COOKIE_NAME, { path: '/' });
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
}
