import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  dbOfflineUntil: number | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'production' ? ['error'] : ['warn'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

/**
 * Marks the database as temporarily unreachable for 15 seconds when a connection error occurs,
 * preventing repeated multi-second connection timeouts within the same request flow.
 */
export function markDatabaseOffline(ttlMs: number = 15000): void {
  globalForPrisma.dbOfflineUntil = Date.now() + ttlMs;
}

export function markDatabaseOnline(): void {
  globalForPrisma.dbOfflineUntil = 0;
}

export function isDatabaseRecentlyOffline(): boolean {
  return Boolean(globalForPrisma.dbOfflineUntil && Date.now() < globalForPrisma.dbOfflineUntil);
}

/**
 * Checks whether the configured MySQL database is currently reachable.
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  if (isDatabaseRecentlyOffline()) return false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    markDatabaseOnline();
    return true;
  } catch {
    markDatabaseOffline();
    return false;
  }
}
