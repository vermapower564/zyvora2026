import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { OtpService } from '@/services/otp.service';
import { markFallbackEmailVerified } from '@/lib/demo-accounts';

const bodySchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit verification code'),
});

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rate = await checkRateLimit(`verify-email-otp:${ip}`, 15, 900);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many attempts. Retry in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const email = session.email.toLowerCase().trim();
    const res = await OtpService.verifyOtp({
      destination: email,
      purpose: 'EMAIL_VERIFICATION',
      code: parsed.data.code,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: res.status || 400 });
    }

    markFallbackEmailVerified(session.id);

    return NextResponse.json({
      success: true,
      message: 'Email verified successfully.',
    });
  } catch {
    return NextResponse.json({ error: 'Email verification failed' }, { status: 500 });
  }
}
