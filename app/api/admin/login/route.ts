import { NextResponse } from 'next/server';
import { loginSchema } from '@/lib/validations';
import { generateSessionToken, isAdminRole, setAuthCookie, verifyPassword } from '@/lib/auth';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { findDemoAccount } from '@/lib/demo-accounts';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`login:admin:${ip}`, 10, 300);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many attempts. Retry in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { identifier, password } = parsed.data;
    const normalizedEmail = identifier.toLowerCase().trim();

    let safeUser: {
      id: string;
      email: string;
      name: string;
      role: string;
      createdAt: string;
      updatedAt: string;
    } | null = null;

    let dbChecked = false;
    if (!isDatabaseRecentlyOffline()) {
      try {
        const dbUser = await prisma.user.findUnique({
          where: { email: normalizedEmail },
        });
        dbChecked = true;
        if (dbUser && isAdminRole(dbUser.role) && verifyPassword(password, dbUser.password)) {
          safeUser = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            role: dbUser.role,
            createdAt: dbUser.createdAt.toISOString(),
            updatedAt: dbUser.updatedAt.toISOString(),
          };
        }
      } catch {
        markDatabaseOffline();
        dbChecked = false;
      }
    }

    if (!safeUser && !dbChecked) {
      const demo = findDemoAccount(normalizedEmail, '');
      if (demo && isAdminRole(demo.role) && verifyPassword(password, demo.passwordHash)) {
        safeUser = {
          id: demo.id,
          email: demo.email,
          name: demo.name,
          role: demo.role,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    if (!safeUser) {
      return NextResponse.json(
        { error: 'Invalid administrator credentials.' },
        { status: 401 }
      );
    }

    const token = await generateSessionToken({
      id: safeUser.id,
      email: safeUser.email,
      name: safeUser.name,
      role: safeUser.role,
      workspace: 'ADMIN',
    });

    const response = NextResponse.json({
      success: true,
      message: 'Admin authenticated',
      user: safeUser,
      token,
    });

    setAuthCookie(response, token);
    return response;
  } catch {
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
