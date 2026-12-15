import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface MemoryBucket {
  timestamps: number[];
}

declare global {
  var __memoryRateLimitStore: Map<string, MemoryBucket> | undefined;
  var __memoryFailureCounter: Map<string, { count: number; expiresAt: number }> | undefined;
}

const memoryStore = globalThis.__memoryRateLimitStore ?? new Map<string, MemoryBucket>();
globalThis.__memoryRateLimitStore = memoryStore;

const failureStore =
  globalThis.__memoryFailureCounter ?? new Map<string, { count: number; expiresAt: number }>();
globalThis.__memoryFailureCounter = failureStore;

const MAX_MEMORY_KEYS = 10_000;

function pruneMemoryStoreIfNeeded(now: number): void {
  if (memoryStore.size < MAX_MEMORY_KEYS) return;
  for (const [k, bucket] of memoryStore.entries()) {
    const latest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
    if (now - latest > 24 * 60 * 60 * 1000) {
      memoryStore.delete(k);
    }
    if (memoryStore.size < MAX_MEMORY_KEYS * 0.8) break;
  }
  if (memoryStore.size >= MAX_MEMORY_KEYS) {
    const oldestKey = memoryStore.keys().next().value;
    if (oldestKey) memoryStore.delete(oldestKey);
  }
}

function pruneFailureStoreIfNeeded(now: number): void {
  if (failureStore.size < MAX_MEMORY_KEYS) return;
  for (const [k, entry] of failureStore.entries()) {
    if (entry.expiresAt <= now) {
      failureStore.delete(k);
    }
    if (failureStore.size < MAX_MEMORY_KEYS * 0.8) break;
  }
  if (failureStore.size >= MAX_MEMORY_KEYS) {
    const oldestKey = failureStore.keys().next().value;
    if (oldestKey) failureStore.delete(oldestKey);
  }
}

let cachedRedis: Redis | null = null;
const cachedLimiters = new Map<string, Ratelimit>();

function getRedisClient(): Redis | null {
  if (cachedRedis) return cachedRedis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }
  cachedRedis = new Redis({ url, token });
  return cachedRedis;
}

function getUpstashLimiter(prefix: string, limit: number, windowSeconds: number): Ratelimit | null {
  const redis = getRedisClient();
  if (!redis) return null;

  const cacheKey = `${prefix}:${limit}:${windowSeconds}`;
  const existing = cachedLimiters.get(cacheKey);
  if (existing) return existing;

  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
    prefix: `thripura:${prefix}`,
    analytics: false,
  });
  cachedLimiters.set(cacheKey, limiter);
  return limiter;
}

async function applyRateLimit(
  prefix: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const upstash = getUpstashLimiter(prefix, limit, windowSeconds);
  if (upstash) {
    try {
      const res = await upstash.limit(identifier);
      return {
        allowed: res.success,
        remaining: res.remaining,
        resetAt: res.reset,
      };
    } catch {
      // Fail-open to local sliding window if Redis is momentarily unreachable in dev
    }
  }

  const now = Date.now();
  pruneMemoryStoreIfNeeded(now);
  const windowMs = windowSeconds * 1000;
  const bucketKey = `${prefix}:${identifier}`;
  const existing = memoryStore.get(bucketKey) ?? { timestamps: [] };
  const active = existing.timestamps.filter((ts) => now - ts < windowMs);

  if (active.length >= limit) {
    memoryStore.set(bucketKey, { timestamps: active });
    const oldest = active[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAt: oldest + windowMs,
    };
  }

  active.push(now);
  memoryStore.set(bucketKey, { timestamps: active });
  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    resetAt: now + windowMs,
  };
}

export async function checkLoginRateLimit(ip: string, email: string): Promise<RateLimitResult> {
  return applyRateLimit("login", `${ip}:${email.toLowerCase()}`, 5, 15 * 60);
}

export async function checkRegisterRateLimit(ip: string): Promise<RateLimitResult> {
  return applyRateLimit("register", ip, 5, 60 * 60);
}

export async function checkForgotPasswordRateLimit(
  ip: string,
  email: string,
): Promise<RateLimitResult> {
  return applyRateLimit("forgot", `${ip}:${email.toLowerCase()}`, 3, 15 * 60);
}

export async function checkResetPasswordRateLimit(ip: string): Promise<RateLimitResult> {
  return applyRateLimit("reset", ip, 5, 15 * 60);
}

export async function checkVerifyEmailRateLimit(ip: string): Promise<RateLimitResult> {
  return applyRateLimit("verify", ip, 10, 15 * 60);
}

export async function checkAdminWriteRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("admin-write", userId, 60, 60);
}

export async function checkAdminUploadRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("admin-upload", userId, 20, 10 * 60);
}

export async function checkChatMessageRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("chat-msg", userId, 20, 60);
}

export async function checkChatUploadRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("chat-upload", userId, 15, 10 * 60);
}

export async function checkChatDailyUploadCap(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("chat-upload-daily", userId, 40, 24 * 60 * 60);
}

export async function checkTypingRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("chat-typing", userId, 30, 60);
}

export async function checkAdminBroadcastEmailRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("admin-broadcast-email", userId, 10, 60 * 60);
}

export async function checkWorkOrderRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("work-order-create", userId, 15, 60 * 60);
}

export async function checkPusherAuthRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("pusher-auth", userId, 60, 60);
}

export async function checkChatReadRateLimit(userId: string): Promise<RateLimitResult> {
  return applyRateLimit("chat-read", userId, 120, 60);
}

export async function checkPublicConfigRateLimit(ip: string): Promise<RateLimitResult> {
  return applyRateLimit("public-config", ip, 120, 60);
}

export async function checkApiReadRateLimit(
  prefix: string,
  identifier: string,
): Promise<RateLimitResult> {
  return applyRateLimit(`read-${prefix}`, identifier, 120, 60);
}

/**
 * Tracks consecutive login failures per IP+email (for triggering Turnstile after failures).
 */
export async function recordLoginFailureSignal(ip: string, email: string): Promise<number> {
  const key = `fail:${ip}:${email.toLowerCase()}`;
  const redis = getRedisClient();
  if (redis) {
    try {
      const count = await redis.incr(key);
      await redis.expire(key, 15 * 60);
      return count;
    } catch {
      // fallback below
    }
  }

  const now = Date.now();
  pruneFailureStoreIfNeeded(now);
  const current = failureStore.get(key);
  if (!current || current.expiresAt <= now) {
    failureStore.set(key, { count: 1, expiresAt: now + 15 * 60 * 1000 });
    return 1;
  }
  const next = current.count + 1;
  failureStore.set(key, { count: next, expiresAt: current.expiresAt });
  return next;
}

export async function getLoginFailureSignal(ip: string, email: string): Promise<number> {
  const key = `fail:${ip}:${email.toLowerCase()}`;
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get<number>(key);
      return typeof raw === "number" ? raw : 0;
    } catch {
      // fallback below
    }
  }

  const now = Date.now();
  pruneFailureStoreIfNeeded(now);
  const current = failureStore.get(key);
  if (!current || current.expiresAt <= now) {
    return 0;
  }
  return current.count;
}

export async function clearLoginFailureSignal(ip: string, email: string): Promise<void> {
  const key = `fail:${ip}:${email.toLowerCase()}`;
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(key);
    } catch {
      // ignore
    }
  }
  failureStore.delete(key);
}

export function resetInMemoryRateLimits(): void {
  memoryStore.clear();
  failureStore.clear();
}
