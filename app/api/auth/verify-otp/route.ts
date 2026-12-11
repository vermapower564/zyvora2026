import { NextResponse } from 'next/server';
import { verifyOtpSchema } from '@/lib/validations';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { formatIndianPhoneE164, normalizeIndianPhone } from '@/lib/utils';
import { OtpService } from '@/services/otp.service';
import { findDemoAccount, markFallbackEmailVerified } from '@/lib/demo-accounts';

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
    const digits = !isEmail ? normalizeIndianPhone(identifier) : '';

    const fallbackUser = findDemoAccount(identifier, digits);
    const result = await OtpService.verifyOtp({
      destination,
      purpose,
      code,
      userMeta: fallbackUser
        ? { email: fallbackUser.email, name: fallbackUser.name, role: fallbackUser.role }
        : undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }

    if (purpose === 'EMAIL_VERIFICATION' && result.userId) {
      markFallbackEmailVerified(result.userId);
    }

    return NextResponse.json({
      success: true,
      message: 'Verification code confirmed.',
      resetToken: result.resetToken,
    });
  } catch {
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
