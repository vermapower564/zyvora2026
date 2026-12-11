import { NextResponse } from 'next/server';
import { getSmtpPublicStatus } from '@/lib/mailer';

export async function GET() {
  return NextResponse.json({
    ok: true,
    smtp: getSmtpPublicStatus(),
  });
}
