export interface BruteForceEntry {
  failures: number;
  lockedUntil: number | null;
}

/**
 * Moderatör girişi brute-force koruması:
 * 5 hatalı denemede ilgili IP 15 dakika (900_000 ms) kilitlenir.
 */
export class ModBruteForceGuard {
  private readonly entries = new Map<string, BruteForceEntry>();
  private readonly maxFailures: number;
  private readonly lockDurationMs: number;

  constructor(maxFailures = 5, lockDurationMs = 15 * 60 * 1000) {
    this.maxFailures = maxFailures;
    this.lockDurationMs = lockDurationMs;
  }

  checkLock(ipHash: string, now = Date.now()): { locked: boolean; retryAfterSeconds: number } {
    const entry = this.entries.get(ipHash);
    if (!entry || entry.lockedUntil === null) {
      return { locked: false, retryAfterSeconds: 0 };
    }
    if (now >= entry.lockedUntil) {
      this.entries.delete(ipHash);
      return { locked: false, retryAfterSeconds: 0 };
    }
    return {
      locked: true,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }

  recordFailure(ipHash: string, now = Date.now()): { locked: boolean; remainingAttempts: number; retryAfterSeconds: number } {
    const current = this.entries.get(ipHash) ?? { failures: 0, lockedUntil: null };
    if (current.lockedUntil !== null && now < current.lockedUntil) {
      return {
        locked: true,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil((current.lockedUntil - now) / 1000),
      };
    }

    const nextFailures = (current.lockedUntil !== null ? 0 : current.failures) + 1;
    if (nextFailures >= this.maxFailures) {
      const lockedUntil = now + this.lockDurationMs;
      this.entries.set(ipHash, { failures: nextFailures, lockedUntil });
      return {
        locked: true,
        remainingAttempts: 0,
        retryAfterSeconds: Math.ceil(this.lockDurationMs / 1000),
      };
    }

    this.entries.set(ipHash, { failures: nextFailures, lockedUntil: null });
    return {
      locked: false,
      remainingAttempts: this.maxFailures - nextFailures,
      retryAfterSeconds: 0,
    };
  }

  recordSuccess(ipHash: string): void {
    this.entries.delete(ipHash);
  }
}

/**
 * IP bazlı eşzamanlı bağlantı limiti (varsayılan: 5).
 */
export class IpConnectionTracker {
  private readonly counts = new Map<string, number>();
  private readonly maxPerIp: number;

  constructor(maxPerIp: number) {
    this.maxPerIp = maxPerIp;
  }

  tryAcquire(ipHash: string): boolean {
    const current = this.counts.get(ipHash) ?? 0;
    if (current >= this.maxPerIp) {
      return false;
    }
    this.counts.set(ipHash, current + 1);
    return true;
  }

  release(ipHash: string): void {
    const current = this.counts.get(ipHash) ?? 0;
    if (current <= 1) {
      this.counts.delete(ipHash);
    } else {
      this.counts.set(ipHash, current - 1);
    }
  }

  getCount(ipHash: string): number {
    return this.counts.get(ipHash) ?? 0;
  }

  getTotalConnections(): number {
    let total = 0;
    for (const c of this.counts.values()) {
      total += c;
    }
    return total;
  }
}

/**
 * Socket event Token Bucket rate limiter:
 * Saniyede maks 8 event; aşılırsa uyarı verir, devam ederse 5 dk geçici ban ile keser.
 */
export class SocketTokenBucket {
  private tokens: number;
  private lastRefillMs: number;
  private warnings = 0;
  private readonly capacity: number;
  private readonly refillPerSec: number;
  private readonly maxWarningsBeforeBan: number;

  constructor(capacity = 8, refillPerSec = 8, maxWarningsBeforeBan = 2, now = Date.now()) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.maxWarningsBeforeBan = maxWarningsBeforeBan;
    this.tokens = capacity;
    this.lastRefillMs = now;
  }

  consume(now = Date.now()): {
    allowed: boolean;
    shouldWarn: boolean;
    shouldBan: boolean;
    warningsRemaining: number;
  } {
    const elapsedSec = Math.max(0, (now - this.lastRefillMs) / 1000);
    if (elapsedSec > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSec);
      this.lastRefillMs = now;
    }

    if (this.tokens >= 1) {
      this.tokens -= 1;
      return {
        allowed: true,
        shouldWarn: false,
        shouldBan: false,
        warningsRemaining: Math.max(0, this.maxWarningsBeforeBan - this.warnings),
      };
    }

    this.warnings += 1;
    if (this.warnings > this.maxWarningsBeforeBan) {
      return {
        allowed: false,
        shouldWarn: false,
        shouldBan: true,
        warningsRemaining: 0,
      };
    }

    return {
      allowed: false,
      shouldWarn: true,
      shouldBan: false,
      warningsRemaining: Math.max(0, this.maxWarningsBeforeBan - this.warnings + 1),
    };
  }
}

export class SlidingWindowLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  allow(key: string, now = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const list = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (list.length >= this.maxRequests) {
      this.buckets.set(key, list);
      return false;
    }
    list.push(now);
    this.buckets.set(key, list);
    return true;
  }
}

export function verifyJoinBotGuard(
  input: { honeypot?: string; formOpenedAt?: number; isReconnect: boolean },
  now = Date.now()
): { ok: boolean; reason?: string } {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, reason: 'Otomatik bot doğrulamasından geçilemedi.' };
  }

  if (!input.isReconnect) {
    if (typeof input.formOpenedAt !== 'number') {
      return { ok: false, reason: 'Geçersiz oturum başlatma zamanı.' };
    }
    const elapsed = now - input.formOpenedAt;
    // Çok hızlı (< 600ms) bot gönderimlerini veya gelecekteki saat manipülasyonlarını reddet
    if (elapsed < 600 || elapsed > 24 * 60 * 60 * 1000) {
      return { ok: false, reason: 'Lütfen formu normal hızda doldurup tekrar deneyin.' };
    }
  }

  return { ok: true };
}
