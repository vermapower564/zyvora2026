import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { sendOtpEmail, getSmtpPublicStatus } from '@/lib/mailer';
import { maskDestination } from '@/lib/utils';
import { OtpService } from '@/services/otp.service';

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const email = session.email.toLowerCase().trim();

    const cooldown = await checkRateLimit(`email-otp:cooldown:${email}`, 1, 60);
    if (!cooldown.allowed) {
      return NextResponse.json(
        { error: `Please wait ${cooldown.retryAfterSeconds}s before resending.` },
        { status: 429 }
      );
    }

    const windowLimit = await checkRateLimit(`email-otp:window:${email}`, 5, 900);
    if (!windowLimit.allowed) {
      return NextResponse.json(
        { error: 'Maximum OTP requests reached. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    const { otp, expiryMinutes } = await OtpService.createOtp({
      userId: session.id,
      destination: email,
      purpose: 'EMAIL_VERIFICATION',
    });

    const mailRes = await sendOtpEmail({
      to: email,
      name: session.name,
      otp,
      purpose: 'EMAIL_VERIFICATION',
      expiryMinutes,
    });

    if (!mailRes.configured) {
      return NextResponse.json(
        {
          error:
            'SMTP email server is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASSWORD in environment variables.',
          smtpConfigured: false,
        },
        { status: 503 }
      );
    }

    if (!mailRes.sent) {
      return NextResponse.json(
        { error: mailRes.error || 'Failed to deliver OTP email via SMTP.', smtpConfigured: true },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Verification code sent to ${maskDestination(email)}.`,
      maskedDestination: maskDestination(email),
      expiryMinutes,
      smtp: getSmtpPublicStatus(),
    });
  } catch {
    return NextResponse.json({ error: 'Unable to send verification code' }, { status: 500 });
  }
}
