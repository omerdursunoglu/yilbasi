import crypto from 'node:crypto';

export interface ModeratorTokenPayload {
  role: 'moderator';
  sid: string;
  iph: string;
  iat: number;
  exp: number;
}

export interface ReconnectTokenPayload {
  role: 'player';
  pid: string;
  epoch: string;
  iat: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signHmac(data: string, secret: string): string {
  return base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * IP adresini gizlilik için deterministik HMAC-SHA256 özetine dönüştürür.
 */
export function hashIp(ip: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`ip:${ip}`).digest('hex').slice(0, 32);
}

/**
 * Moderatör PIN değerini sabit zamanlı karşılaştırma (crypto.timingSafeEqual) ile doğrular.
 */
export function verifyModeratorPin(inputPin: string, expectedPin: string): boolean {
  if (!inputPin || !expectedPin) return false;
  return constantTimeStringEqual(inputPin, expectedPin);
}

const STEALTH_MOD_USERNAME = 'ece';
const STEALTH_MOD_PASSWORD = 'ecekilic34';

/**
 * Sıradan giriş formundan yönetici kimliği doğrulaması (Ece + şifre).
 */
export function verifyStealthModCredentials(nickname: string, password: string): boolean {
  const normalizedNick = nickname.trim().toLocaleLowerCase('tr-TR');
  const trimmedPass = password.trim();
  if (normalizedNick !== STEALTH_MOD_USERNAME || !trimmedPass) return false;
  return constantTimeStringEqual(trimmedPass, STEALTH_MOD_PASSWORD);
}

export function signModeratorToken(
  sessionId: string,
  ipHash: string,
  secret: string,
  ttlMs = 12 * 60 * 60 * 1000
): string {
  const now = Date.now();
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj: ModeratorTokenPayload = {
    role: 'moderator',
    sid: sessionId,
    iph: ipHash,
    iat: now,
    exp: now + ttlMs,
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const unsigned = `${header}.${payload}`;
  const sig = signHmac(unsigned, secret);
  return `${unsigned}.${sig}`;
}

export function verifyModeratorToken(
  token: string | undefined | null,
  secret: string
): ModeratorTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(base64UrlDecode(headerB64)) as { alg?: string; typ?: string };
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

    const expectedSig = signHmac(`${headerB64}.${payloadB64}`, secret);
    if (!constantTimeStringEqual(sigB64, expectedSig)) return null;

    const payload = JSON.parse(base64UrlDecode(payloadB64)) as Partial<ModeratorTokenPayload>;
    if (
      payload.role !== 'moderator' ||
      typeof payload.sid !== 'string' ||
      typeof payload.iph !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Date.now()
    ) {
      return null;
    }

    return payload as ModeratorTokenPayload;
  } catch {
    return null;
  }
}

export function signReconnectToken(
  playerId: string,
  roomEpoch: string,
  secret: string
): string {
  const payloadObj: ReconnectTokenPayload = {
    role: 'player',
    pid: playerId,
    epoch: roomEpoch,
    iat: Date.now(),
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const sig = signHmac(`recon.${payload}`, secret);
  return `${payload}.${sig}`;
}

export function verifyReconnectToken(
  token: string | undefined | null,
  expectedEpoch: string,
  secret: string
): ReconnectTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = signHmac(`recon.${payloadB64}`, secret);
    if (!constantTimeStringEqual(sigB64, expectedSig)) return null;

    const payload = JSON.parse(base64UrlDecode(payloadB64)) as Partial<ReconnectTokenPayload>;
    if (
      payload.role !== 'player' ||
      typeof payload.pid !== 'string' ||
      payload.epoch !== expectedEpoch ||
      typeof payload.iat !== 'number'
    ) {
      return null;
    }

    return payload as ReconnectTokenPayload;
  } catch {
    return null;
  }
}
