import { NextResponse } from 'next/server';
import { forgotPasswordSchema } from '@/lib/validations';
import { generateOtpCode, hashSecret } from '@/lib/auth';
import { sendOtpEmail } from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { formatIndianPhoneE164, maskDestination, normalizeIndianPhone } from '@/lib/utils';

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

    const expiryMinutes = Math.max(1, parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10));
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
    const otpCode = generateOtpCode();
    const codeHash = hashSecret(`${destination}:PASSWORD_RESET:${otpCode}`);

    try {
      const user = await prisma.user.findFirst({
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

      if (user) {
        await prisma.otpVerification.create({
          data: {
            userId: user.id,
            destination,
            type: 'PASSWORD_RESET',
            codeHash,
            expiresAt,
            maxAttempts: 5,
          },
        });

        await sendOtpEmail({
          to: user.email,
          name: user.name,
          otp: otpCode,
          purpose: 'PASSWORD_RESET',
          expiryMinutes,
        });
      }
    } catch {
      // Do not leak internal database errors on password recovery
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
      maskedDestination: maskDestination(destination),
      expiryMinutes,
    });
  } catch {
    return NextResponse.json({ error: 'Unable to process request' }, { status: 500 });
  }
}
