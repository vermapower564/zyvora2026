import { NextResponse } from 'next/server';
import { forgotPasswordSchema } from '@/lib/validations';
import { getSmtpPublicStatus, sendOtpEmail } from '@/lib/mailer';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { formatIndianPhoneE164, maskDestination, normalizeIndianPhone } from '@/lib/utils';
import { findDemoAccount } from '@/lib/demo-accounts';
import { OtpService } from '@/services/otp.service';

const GENERIC_SUCCESS_MESSAGE =
  'If an account exists for this information, a verification code has been sent.';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const ipRate = await checkRateLimit(`forgot:ip:${ip}`, 10, 900);
    if (!ipRate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${ipRate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { identifier } = parsed.data;
    const isEmail = identifier.includes('@');
    const destination = isEmail
      ? identifier.toLowerCase().trim()
      : formatIndianPhoneE164(identifier);
    const digits = !isEmail ? normalizeIndianPhone(identifier) : '';

    // Cooldown check (60 seconds between resend requests per destination)
    const cooldown = await checkRateLimit(`otp:cooldown:${destination}`, 1, 60);
    if (!cooldown.allowed) {
      return NextResponse.json(
        { error: `Please wait ${cooldown.retryAfterSeconds}s before requesting another code.` },
        { status: 429 }
      );
    }

    // Max 5 OTP requests per 15 minutes per destination
    const destWindow = await checkRateLimit(`otp:window:${destination}`, 5, 900);
    if (!destWindow.allowed) {
      return NextResponse.json(
        { error: 'Maximum OTP requests reached. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    let matchedUser: { id: string; email: string; name: string } | null = null;
    let dbChecked = false;

    if (!isDatabaseRecentlyOffline()) {
      try {
        const dbUser = await prisma.user.findFirst({
          where: isEmail
            ? { email: destination }
            : {
                OR: [
                  { phone: destination },
                  { phone: digits },
                  { phone: { contains: digits } },
                ],
              },
        });
        dbChecked = true;
        if (dbUser) {
          matchedUser = { id: dbUser.id, email: dbUser.email, name: dbUser.name };
        }
      } catch {
        markDatabaseOffline();
        dbChecked = false;
      }
    }

    if (!matchedUser && !dbChecked) {
      const fallback = findDemoAccount(identifier, digits);
      if (fallback) {
        matchedUser = { id: fallback.id, email: fallback.email, name: fallback.name };
      }
    }

    let smtpDelivery: { sent: boolean; configured: boolean } = {
      sent: false,
      configured: getSmtpPublicStatus().configured,
    };

    if (matchedUser) {
      const { otp, expiryMinutes } = await OtpService.createOtp({
        userId: matchedUser.id,
        destination,
        purpose: 'PASSWORD_RESET',
      });

      const emailRes = await sendOtpEmail({
        to: matchedUser.email,
        name: matchedUser.name,
        otp,
        purpose: 'PASSWORD_RESET',
        expiryMinutes,
      });

      smtpDelivery = {
        sent: emailRes.sent,
        configured: emailRes.configured,
      };
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
      maskedDestination: maskDestination(destination),
      expiryMinutes: OtpService.getExpiryMinutes(),
      smtpConfigured: smtpDelivery.configured,
      emailDelivered: smtpDelivery.sent,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to process request' }, { status: 500 });
  }
}
