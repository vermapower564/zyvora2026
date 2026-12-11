import { NextResponse } from 'next/server';
import { changePasswordSchema } from '@/lib/validations';
import {
  getSessionFromRequest,
  hashPassword,
  verifyPassword,
} from '@/lib/auth';
import { sendSecurityAlertEmail } from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { ActivityService } from '@/services/activity.service';

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { currentPassword, newPassword } = parsed.data;

    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) {
      return NextResponse.json({ error: 'Account record not found in database.' }, { status: 404 });
    }

    if (!verifyPassword(currentPassword, user.password)) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
    }

    const nextHash = hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          password: nextHash,
          passwordChangedAt: new Date(),
        },
      });

      await tx.notification.create({
        data: {
          userId: user.id,
          title: 'Password Changed',
          message: 'Your ZYVORA password was updated from account security settings.',
          type: 'SECURITY',
        },
      });
    });

    await ActivityService.logActivity({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      module: 'SECURITY',
      details: 'Password changed from account security settings',
    });

    await sendSecurityAlertEmail({
      to: user.email,
      name: user.name,
      eventTitle: 'Your ZYVORA password was changed',
      eventDetail: 'Your account password was changed from your Security Settings panel.',
    });

    return NextResponse.json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to change password' }, { status: 500 });
  }
}
