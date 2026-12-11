import { NextResponse } from 'next/server';
import { verifyOtpSchema } from '@/lib/validations';
import { generateSecureToken, hashSecret } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { formatIndianPhoneE164 } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`verify-otp:${ip}`, 20, 900);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { identifier, code, purpose } = parsed.data;
    const isEmail = identifier.includes('@');
    const destination = isEmail
      ? identifier.toLowerCase().trim()
      : formatIndianPhoneE164(identifier);

    const record = await prisma.otpVerification.findFirst({
      where: {
        destination,
        type: purpose,
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      return NextResponse.json({ error: 'Invalid or expired verification code.' }, { status: 400 });
    }

    if (record.expiresAt <= new Date()) {
      return NextResponse.json(
        { error: 'Verification code has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    if (record.attempts >= record.maxAttempts) {
      return NextResponse.json(
        { error: 'Maximum verification attempts exceeded. Please request a new code.' },
        { status: 429 }
      );
    }

    const expectedHash = hashSecret(`${destination}:${purpose}:${code}`);
    if (record.codeHash !== expectedHash) {
      await prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json({ error: 'Invalid verification code.' }, { status: 400 });
    }

    // Mark OTP as used (single-use) and generate password reset token if applicable
    const rawResetToken = generateSecureToken();
    const resetTokenHash = hashSecret(rawResetToken);

    await prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      if (purpose === 'PASSWORD_RESET' && record.userId) {
        await tx.passwordReset.create({
          data: {
            userId: record.userId,
            tokenHash: resetTokenHash,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000),
          },
        });
      }

      if (purpose === 'EMAIL_VERIFICATION' && record.userId) {
        await tx.user.update({
          where: { id: record.userId },
          data: { emailVerifiedAt: new Date() },
        });
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Verification code confirmed.',
      resetToken: purpose === 'PASSWORD_RESET' ? rawResetToken : undefined,
    });
  } catch {
    return NextResponse.json(
      { error: 'Verification service unavailable. Please check database connectivity.' },
      { status: 500 }
    );
  }
}
