import { NextResponse } from 'next/server';
import { checkDatabaseConnection } from '@/lib/prisma';

export async function GET() {
  const dbConnected = await checkDatabaseConnection();
  return NextResponse.json({
    ok: true,
    service: 'zyvora-api',
    database: dbConnected ? 'connected' : 'fallback',
    timestamp: new Date().toISOString(),
  });
}
