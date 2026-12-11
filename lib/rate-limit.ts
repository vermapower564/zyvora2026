import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from './prisma';

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Database-backed rate limiter with in-memory fallback for serverless and local resilience.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowSeconds * 1000);

  if (!isDatabaseRecentlyOffline()) {
    try {
      const existing = await prisma.rateLimit.findUnique({
        where: { key },
      });

      if (!existing || existing.resetAt <= now) {
        await prisma.rateLimit.upsert({
          where: { key },
          create: { key, count: 1, resetAt: nextReset },
          update: { count: 1, resetAt: nextReset },
        });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          retryAfterSeconds: windowSeconds,
        };
      }

      if (existing.count >= maxRequests) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((existing.resetAt.getTime() - now.getTime()) / 1000)
        );
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      const updated = await prisma.rateLimit.update({
        where: { key },
        data: { count: { increment: 1 } },
      });

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - updated.count),
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((updated.resetAt.getTime() - now.getTime()) / 1000)
        ),
      };
    } catch {
      markDatabaseOffline();
    }
  }

  // Memory fallback when database is unavailable
  const nowMs = Date.now();
  const bucket = memoryBuckets.get(key);
  if (!bucket || bucket.resetAt <= nowMs) {
    memoryBuckets.set(key, { count: 1, resetAt: nowMs + windowSeconds * 1000 });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: windowSeconds,
    };
  }

  if (bucket.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - nowMs) / 1000)),
    };
  }

  bucket.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - nowMs) / 1000)),
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || '127.0.0.1';
}
