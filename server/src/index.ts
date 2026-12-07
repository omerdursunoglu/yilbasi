import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { Server as SocketIOServer } from 'socket.io';
import { loadEnvConfig, type AppConfig } from './config/env.js';
import { RoomManager } from './engine/RoomManager.js';
import { AvatarStore } from './persistence/avatarStore.js';
import { PersistenceStore } from './persistence/sqlite.js';
import { registerSecurityHeaders } from './security/headers.js';
import { IpConnectionTracker, ModBruteForceGuard } from './security/rateLimit.js';
import { registerHttpRoutes } from './transport/httpRoutes.js';
import { attachSocketHandlers } from './transport/socketHandlers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function isOriginAllowed(origin: string | undefined, allowedOrigins: string[], isDev: boolean): boolean {
  if (!origin) return true; // Same-origin curl / healthcheck
  if (allowedOrigins.includes('*')) return true;
  if (allowedOrigins.includes(origin)) return true;

  // Geliştirme/yerel ağ modunda aynı Wi-Fi'daki iPad/telefon (192.168.x.x, 10.x.x.x, 172.16-31.x.x) erişimi kolaylığı
  if (isDev) {
    try {
      const url = new URL(origin);
      const host = url.hostname;
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host.startsWith('192.168.') ||
        host.startsWith('10.') ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host)
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

export async function createServerApp(
  overrideConfig?: Partial<AppConfig> & {
    entryPin?: string;
    entryPinEnabled?: boolean;
    roomActive?: boolean;
  }
) {
  const config: AppConfig = {
    ...loadEnvConfig(),
    ...overrideConfig,
  };

  const app = Fastify({
    logger: config.nodeEnv !== 'test',
    trustProxy: config.trustProxy,
    bodyLimit: 8192,
  });

  const isDev = config.nodeEnv !== 'production';

  await app.register(fastifyCookie);
  await app.register(fastifyCors, {
    credentials: true,
    origin: (origin, cb) => {
      if (isOriginAllowed(origin, config.allowedOrigins, isDev)) {
        cb(null, true);
      } else {
        cb(new Error('CORS_NOT_ALLOWED'), false);
      }
    },
  });

  registerSecurityHeaders(app, isDev);

  const store = new PersistenceStore(config.sqlitePath);
  const avatarStore = new AvatarStore();
  const bruteForceGuard = new ModBruteForceGuard(5, 15 * 60 * 1000);
  const ipTracker = new IpConnectionTracker(config.maxConnectionsPerIp);

  let broadcasterProxy: ReturnType<typeof attachSocketHandlers> | null = null;
  const room = new RoomManager(store, config.jwtSecret, {
    onStateChanged: () => {
      broadcasterProxy?.broadcastState();
    },
    onRoomClosed: () => {
      broadcasterProxy?.handleRoomClosed();
    },
    onChatCleared: () => {
      broadcasterProxy?.broadcastChatCleared();
    },
    onChatDeleted: (messageId) => {
      broadcasterProxy?.broadcastChatDeleted(messageId);
    },
    onPlayerAdmitted: (waitingId, payload) => {
      broadcasterProxy?.notifyAdmitted(waitingId, payload);
    },
    onPlayerRemoved: (playerId) => {
      broadcasterProxy?.disconnectRemoved(playerId);
    },
    onPlayerBanned: (playerId, ipHash, deviceId, scope, reason, expiresAt) => {
      broadcasterProxy?.disconnectBanned(playerId, ipHash, deviceId, scope, reason, expiresAt);
    },
  }, avatarStore);

  if (overrideConfig?.maxConnectionsPerIp !== undefined) {
    room.initializeMaxConnectionsFromEnv(config.maxConnectionsPerIp);
  }
  if (overrideConfig?.entryPin !== undefined || overrideConfig?.entryPinEnabled !== undefined) {
    room.configureEntryPin(
      overrideConfig.entryPin ?? '2027',
      overrideConfig.entryPinEnabled ?? true
    );
  }
  if (overrideConfig?.roomActive !== undefined) {
    room.setRoomActive(overrideConfig.roomActive);
  }
  const initialSecurity = room.getSecuritySettings();
  ipTracker.setMaxPerIp(
    overrideConfig?.maxConnectionsPerIp !== undefined
      ? config.maxConnectionsPerIp
      : initialSecurity.maxConnectionsPerIp
  );
  bruteForceGuard.configure({
    maxFailures: initialSecurity.bruteForceMaxAttempts,
    lockDurationMs: initialSecurity.bruteForceLockMinutes * 60_000,
  });

  room.setSecurityHooks({
    getBruteForceLockedCount: () => bruteForceGuard.getLockedCount(),
    clearBruteForceLocks: () => bruteForceGuard.clearAllLocks(),
    onSecuritySettingsChanged: (settings) => {
      ipTracker.setMaxPerIp(settings.maxConnectionsPerIp);
      bruteForceGuard.configure({
        maxFailures: settings.bruteForceMaxAttempts,
        lockDurationMs: settings.bruteForceLockMinutes * 60_000,
      });
    },
  });

  registerHttpRoutes(app, {
    config,
    store,
    avatarStore,
    bruteForceGuard,
    getSecuritySettings: () => room.getSecuritySettings(),
    getEffectiveModeratorPin: () => room.getEffectiveModeratorPin(config.moderatorPin),
    getTiktokLiveUrl: () => room.getTiktokLiveUrl(),
  });

  // Production build'de client/dist statik dosyalarını sun
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDistPath)) {
    await app.register(fastifyStatic, {
      root: clientDistPath,
      prefix: '/',
      wildcard: false,
    });

    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/') || req.url.startsWith('/socket.io/')) {
        return reply.status(404).send({ ok: false, message: 'Bulunamadı' });
      }
      return reply.sendFile('index.html');
    });
  }

  const io = new SocketIOServer(app.server, {
    transports: ['websocket', 'polling'],
    maxHttpBufferSize: 16384,
    cors: {
      credentials: true,
      origin: (origin, cb) => {
        if (isOriginAllowed(origin, config.allowedOrigins, isDev)) {
          cb(null, true);
        } else {
          cb(new Error('CORS_NOT_ALLOWED'), false);
        }
      },
    },
  });

  broadcasterProxy = attachSocketHandlers(io, {
    config,
    room,
    store,
    ipTracker,
  });

  room.startTickLoop(500);

  const shutdown = async () => {
    room.destroy();
    await io.close();
    await app.close();
    store.close();
  };

  return {
    app,
    io,
    room,
    store,
    config,
    shutdown,
  };
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  createServerApp()
    .then(async ({ app, config, shutdown }) => {
      await app.listen({ port: config.port, host: config.host });
      console.log(
        `✨ ECE'nin YILBAŞI PARTİSİ sunucusu hazır: http://${config.host}:${config.port}`
      );
      const nets = os.networkInterfaces();
      for (const list of Object.values(nets)) {
        for (const net of list ?? []) {
          if (net.family === 'IPv4' && !net.internal) {
            console.log(`📱 Yerel Ağ (iPad/Telefon) erişimi: http://${net.address}:${config.port}`);
          }
        }
      }

      const handleSignal = () => {
        void shutdown().finally(() => process.exit(0));
      };
      process.on('SIGINT', handleSignal);
      process.on('SIGTERM', handleSignal);
    })
    .catch((err) => {
      console.error('Sunucu başlatılamadı:', err);
      process.exit(1);
    });
}
