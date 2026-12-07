import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().min(1).default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MODERATOR_PIN: z.string().min(4).default('1234'),
  JWT_SECRET: z
    .string()
    .min(16)
    .default('dev-only-insecure-secret-change-in-production-32chars'),
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:3001,http://127.0.0.1:5173,http://127.0.0.1:3001,https://omerdursunoglu.github.io'),
  MAX_CONNECTIONS_PER_IP: z.coerce.number().int().min(1).max(100).default(5),
  SQLITE_PATH: z.string().min(1).default('./server/data/yilbasi.sqlite'),
  TRUST_PROXY: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) =>
      v === undefined ? undefined : v === true || v === 'true' || v === '1'
    ),
  VOICE_ICE_SERVERS_JSON: z.string().optional(),
});

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: 'development' | 'production' | 'test';
  moderatorPin: string;
  jwtSecret: string;
  allowedOrigins: string[];
  maxConnectionsPerIp: number;
  sqlitePath: string;
  trustProxy: boolean;
  voiceIceServers: IceServerConfig[];
}

const DEFAULT_PLACEHOLDER_SECRET = 'dev-only-insecure-secret-change-in-production-32chars';

export function loadEnvConfig(rawEnv: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = EnvSchema.parse(rawEnv);

  if (parsed.NODE_ENV === 'production') {
    if (
      parsed.JWT_SECRET === DEFAULT_PLACEHOLDER_SECRET ||
      parsed.JWT_SECRET.includes('replace-with') ||
      parsed.JWT_SECRET.length < 32
    ) {
      throw new Error(
        'Güvenlik Hatası: Production modunda güçlü bir JWT_SECRET (>= 32 karakter) zorunludur.'
      );
    }
  }

  const allowedOrigins = parsed.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const moderatorPin =
    parsed.MODERATOR_PIN === 'ECE2027!Manifest#Live' ? '1234' : parsed.MODERATOR_PIN;

  let voiceIceServers: IceServerConfig[] = [];
  if (parsed.VOICE_ICE_SERVERS_JSON) {
    try {
      const rawIce = JSON.parse(parsed.VOICE_ICE_SERVERS_JSON) as unknown;
      if (Array.isArray(rawIce)) {
        voiceIceServers = rawIce.filter(
          (item): item is IceServerConfig =>
            typeof item === 'object' &&
            item !== null &&
            'urls' in item &&
            (typeof (item as { urls: unknown }).urls === 'string' ||
              Array.isArray((item as { urls: unknown }).urls))
        );
      }
    } catch {
      voiceIceServers = [];
    }
  }

  return {
    port: parsed.PORT,
    host: parsed.HOST,
    nodeEnv: parsed.NODE_ENV,
    moderatorPin,
    jwtSecret: parsed.JWT_SECRET,
    allowedOrigins,
    maxConnectionsPerIp: parsed.MAX_CONNECTIONS_PER_IP,
    sqlitePath: parsed.SQLITE_PATH,
    trustProxy: parsed.TRUST_PROXY ?? parsed.NODE_ENV === 'production',
    voiceIceServers,
  };
}
