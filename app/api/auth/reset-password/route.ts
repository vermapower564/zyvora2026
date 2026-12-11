import { NextResponse } from 'next/server';
import { resetPasswordSchema } from '@/lib/validations';
import { hashPassword, hashSecret } from '@/lib/auth';
import { sendSecurityAlertEmail } from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { ActivityService } from '@/services/activity.service';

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
    const tokenHash = hashSecret(resetToken);

    const resetRecord = await prisma.passwordReset.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!resetRecord) {
      return NextResponse.json(
        { error: 'Password reset link or token is invalid or expired.' },
        { status: 400 }
      );
    }

    const newHash = hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: resetRecord.userId },
        data: {
          password: newHash,
          passwordChangedAt: new Date(),
        },
      });

      await tx.passwordReset.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      });

      await tx.notification.create({
        data: {
          userId: resetRecord.userId,
          title: 'Password Reset Completed',
          message: 'Your ZYVORA account password was recently reset.',
          type: 'SECURITY',
        },
      });
    });

    await ActivityService.logActivity({
      actorId: resetRecord.userId,
      actorName: resetRecord.user.name,
      actorRole: resetRecord.user.role,
      action: 'PASSWORD_RESET',
      module: 'SECURITY',
      details: 'Password reset completed via verified OTP',
    });

    await sendSecurityAlertEmail({
      to: resetRecord.user.email,
      name: resetRecord.user.name,
      eventTitle: 'Your ZYVORA password was reset',
      eventDetail: 'Your ZYVORA password was successfully updated using a verified one-time security code.',
    });

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully. You can now log in with your new password.',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 });
  }
}
