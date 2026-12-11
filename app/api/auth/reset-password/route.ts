import { NextResponse } from 'next/server';
import { resetPasswordSchema } from '@/lib/validations';
import { hashPassword } from '@/lib/auth';
import { sendSecurityAlertEmail } from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { ActivityService } from '@/services/activity.service';
import { OtpService } from '@/services/otp.service';
import { updateFallbackPassword } from '@/lib/demo-accounts';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`reset-password:${ip}`, 10, 900);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { resetToken, newPassword } = parsed.data;
    const tokenInfo = await OtpService.consumeResetToken(resetToken);

    if (!tokenInfo.ok || !tokenInfo.userId) {
      return NextResponse.json(
        { error: 'Password reset link or token is invalid or expired.' },
        { status: 400 }
      );
    }

    const newHash = hashPassword(newPassword);

    if (tokenInfo.fromDb && tokenInfo.resetRecordId) {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: tokenInfo.userId },
          data: {
            password: newHash,
            passwordChangedAt: new Date(),
          },
        });

        await tx.passwordReset.update({
          where: { id: tokenInfo.resetRecordId },
          data: { usedAt: new Date() },
        });

        await tx.notification.create({
          data: {
            userId: tokenInfo.userId!,
            title: 'Password Reset Completed',
            message: 'Your ZYVORA account password was recently reset.',
            type: 'SECURITY',
          },
        });
      });
    } else {
      updateFallbackPassword(tokenInfo.userId, newHash);
    }

    await ActivityService.logActivity({
      actorId: tokenInfo.userId,
      actorName: tokenInfo.name || 'ZYVORA User',
      actorRole: tokenInfo.role || 'CUSTOMER',
      action: 'PASSWORD_RESET',
      module: 'SECURITY',
      details: 'Password reset completed via verified SMTP OTP',
    });

    if (tokenInfo.email) {
      await sendSecurityAlertEmail({
        to: tokenInfo.email,
        name: tokenInfo.name || 'Customer',
        eventTitle: 'Your ZYVORA password was reset',
        eventDetail:
          'Your ZYVORA password was successfully updated using a verified one-time security code.',
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully. You can now log in with your new password.',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 });
  }
}
