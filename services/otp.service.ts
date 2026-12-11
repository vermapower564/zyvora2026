import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '../lib/prisma';
import { generateOtpCode, generateSecureToken, hashSecret } from '../lib/auth';

export type OtpPurpose =
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'LOGIN_VERIFICATION'
  | 'CHANGE_EMAIL'
  | 'CHANGE_PASSWORD'
  | 'SECURITY_VERIFICATION';

interface FallbackOtpRecord {
  id: string;
  userId: string | null;
  destination: string;
  type: OtpPurpose;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  usedAt: Date | null;
  createdAt: Date;
}

interface FallbackResetRecord {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

const globalForOtp = globalThis as unknown as {
  zyvoraOtpFallback: FallbackOtpRecord[] | undefined;
  zyvoraResetFallback: FallbackResetRecord[] | undefined;
};

function getOtpStore(): FallbackOtpRecord[] {
  if (!globalForOtp.zyvoraOtpFallback) globalForOtp.zyvoraOtpFallback = [];
  return globalForOtp.zyvoraOtpFallback;
}

function getResetStore(): FallbackResetRecord[] {
  if (!globalForOtp.zyvoraResetFallback) globalForOtp.zyvoraResetFallback = [];
  return globalForOtp.zyvoraResetFallback;
}

export class OtpService {
  public static getExpiryMinutes(): number {
    const parsed = parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10);
    return Number.isNaN(parsed) || parsed < 1 ? 5 : parsed;
  }

  public static async createOtp(params: {
    userId: string | null;
    destination: string;
    purpose: OtpPurpose;
  }): Promise<{ otp: string; expiryMinutes: number }> {
    const expiryMinutes = this.getExpiryMinutes();
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
    const otp = generateOtpCode();
    const codeHash = hashSecret(`${params.destination}:${params.purpose}:${otp}`);

    if (!isDatabaseRecentlyOffline()) {
      try {
        await prisma.otpVerification.create({
          data: {
            userId: params.userId,
            destination: params.destination,
            type: params.purpose,
            codeHash,
            expiresAt,
            maxAttempts: 5,
          },
        });
        return { otp, expiryMinutes };
      } catch {
        markDatabaseOffline();
      }
    }

    getOtpStore().unshift({
      id: `otp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: params.userId,
      destination: params.destination,
      type: params.purpose,
      codeHash,
      expiresAt,
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      createdAt: new Date(),
    });

    return { otp, expiryMinutes };
  }

  public static async verifyOtp(params: {
    destination: string;
    purpose: OtpPurpose;
    code: string;
    userMeta?: { email: string; name: string; role: string };
  }): Promise<{
    ok: boolean;
    error?: string;
    status?: number;
    userId?: string | null;
    resetToken?: string;
  }> {
    const expectedHash = hashSecret(`${params.destination}:${params.purpose}:${params.code}`);

    if (!isDatabaseRecentlyOffline()) {
      try {
        const record = await prisma.otpVerification.findFirst({
          where: {
            destination: params.destination,
            type: params.purpose,
            usedAt: null,
          },
          orderBy: { createdAt: 'desc' },
        });

        if (!record) {
          return { ok: false, error: 'Invalid or expired verification code.', status: 400 };
        }
        if (record.expiresAt <= new Date()) {
          return { ok: false, error: 'Verification code has expired. Request a new code.', status: 400 };
        }
        if (record.attempts >= record.maxAttempts) {
          return {
            ok: false,
            error: 'Maximum verification attempts exceeded. Request a new code.',
            status: 429,
          };
        }
        if (record.codeHash !== expectedHash) {
          await prisma.otpVerification.update({
            where: { id: record.id },
            data: { attempts: { increment: 1 } },
          });
          return { ok: false, error: 'Invalid verification code.', status: 400 };
        }

        const rawResetToken = generateSecureToken();
        const resetTokenHash = hashSecret(rawResetToken);

        await prisma.$transaction(async (tx) => {
          await tx.otpVerification.update({
            where: { id: record.id },
            data: { usedAt: new Date() },
          });

          if (params.purpose === 'PASSWORD_RESET' && record.userId) {
            await tx.passwordReset.create({
              data: {
                userId: record.userId,
                tokenHash: resetTokenHash,
                expiresAt: new Date(Date.now() + 15 * 60 * 1000),
              },
            });
          }

          if (params.purpose === 'EMAIL_VERIFICATION' && record.userId) {
            await tx.user.update({
              where: { id: record.userId },
              data: { emailVerifiedAt: new Date() },
            });
          }
        });

        return {
          ok: true,
          userId: record.userId,
          resetToken: params.purpose === 'PASSWORD_RESET' ? rawResetToken : undefined,
        };
      } catch {
        markDatabaseOffline();
      }
    }

    // Fallback in-memory OTP verification when DB is offline
    const store = getOtpStore();
    const record = store.find(
      (r) =>
        r.destination === params.destination &&
        r.type === params.purpose &&
        r.usedAt === null
    );

    if (!record) {
      return { ok: false, error: 'Invalid or expired verification code.', status: 400 };
    }
    if (record.expiresAt <= new Date()) {
      return { ok: false, error: 'Verification code has expired. Request a new code.', status: 400 };
    }
    if (record.attempts >= record.maxAttempts) {
      return {
        ok: false,
        error: 'Maximum verification attempts exceeded. Request a new code.',
        status: 429,
      };
    }
    if (record.codeHash !== expectedHash) {
      record.attempts += 1;
      return { ok: false, error: 'Invalid verification code.', status: 400 };
    }

    record.usedAt = new Date();
    let rawResetToken: string | undefined;

    if (params.purpose === 'PASSWORD_RESET' && record.userId) {
      rawResetToken = generateSecureToken();
      getResetStore().unshift({
        id: `rst_${Date.now()}`,
        userId: record.userId,
        email: params.userMeta?.email || params.destination,
        name: params.userMeta?.name || 'ZYVORA User',
        role: params.userMeta?.role || 'CUSTOMER',
        tokenHash: hashSecret(rawResetToken),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        usedAt: null,
      });
    }

    return { ok: true, userId: record.userId, resetToken: rawResetToken };
  }

  public static async consumeResetToken(resetToken: string): Promise<{
    ok: boolean;
    userId?: string;
    email?: string;
    name?: string;
    role?: string;
    fromDb?: boolean;
    resetRecordId?: string;
  }> {
    const tokenHash = hashSecret(resetToken);

    if (!isDatabaseRecentlyOffline()) {
      try {
        const record = await prisma.passwordReset.findFirst({
          where: {
            tokenHash,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          include: { user: true },
        });
        if (!record) return { ok: false };
        return {
          ok: true,
          fromDb: true,
          resetRecordId: record.id,
          userId: record.userId,
          email: record.user.email,
          name: record.user.name,
          role: record.user.role,
        };
      } catch {
        markDatabaseOffline();
      }
    }

    const fallback = getResetStore().find(
      (r) => r.tokenHash === tokenHash && r.usedAt === null && r.expiresAt > new Date()
    );
    if (!fallback) return { ok: false };
    fallback.usedAt = new Date();

    return {
      ok: true,
      fromDb: false,
      userId: fallback.userId,
      email: fallback.email,
      name: fallback.name,
      role: fallback.role,
    };
  }
}
