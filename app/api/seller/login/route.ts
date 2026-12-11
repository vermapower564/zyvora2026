import { NextResponse } from 'next/server';
import { loginSchema } from '@/lib/validations';
import { generateSessionToken, setAuthCookie, verifyPassword } from '@/lib/auth';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { findDemoAccount } from '@/lib/demo-accounts';
import { normalizeIndianPhone } from '@/lib/utils';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`login:seller:${ip}`, 15, 300);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Retry in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { identifier, password } = parsed.data;
    const isEmail = identifier.includes('@');
    const digits = !isEmail ? normalizeIndianPhone(identifier) : '';

    let safeUser: {
      id: string;
      email: string;
      name: string;
      role: string;
      sellerId?: string;
      createdAt: string;
      updatedAt: string;
    } | null = null;

    let dbChecked = false;
    if (!isDatabaseRecentlyOffline()) {
      try {
        const dbUser = await prisma.user.findFirst({
          where: isEmail
            ? { email: identifier.toLowerCase().trim() }
            : { phone: { contains: digits } },
          include: { sellerProfile: true },
        });

        dbChecked = true;
        if (
          dbUser &&
          verifyPassword(password, dbUser.password) &&
          (dbUser.role === 'SELLER' ||
            dbUser.role === 'ADMIN' ||
            dbUser.role === 'SUPER_ADMIN' ||
            !!dbUser.sellerProfile)
        ) {
          safeUser = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            role: dbUser.role === 'CUSTOMER' && dbUser.sellerProfile ? 'SELLER' : dbUser.role,
            sellerId: dbUser.sellerProfile?.id,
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
      const demo = findDemoAccount(identifier, digits);
      if (
        demo &&
        (demo.role === 'SELLER' || demo.role === 'ADMIN' || demo.role === 'SUPER_ADMIN') &&
        verifyPassword(password, demo.passwordHash)
      ) {
        safeUser = {
          id: demo.id,
          email: demo.email,
          name: demo.name,
          role: demo.role,
          sellerId: demo.sellerId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    if (!safeUser) {
      return NextResponse.json(
        { error: 'Invalid seller credentials or store not registered.' },
        { status: 401 }
      );
    }

    const token = await generateSessionToken({
      id: safeUser.id,
      email: safeUser.email,
      name: safeUser.name,
      role: safeUser.role,
      workspace: 'SELLER',
      sellerId: safeUser.sellerId,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Seller login successful',
      user: safeUser,
      token,
    });

    setAuthCookie(response, token);
    return response;
  } catch {
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
