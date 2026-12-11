import { NextResponse } from 'next/server';
import { loginSchema } from '@/lib/validations';
import {
  generateSessionToken,
  setAuthCookie,
  verifyPassword,
} from '@/lib/auth';
import { normalizeIndianPhone, formatIndianPhoneE164 } from '@/lib/utils';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { findDemoAccount } from '@/lib/demo-accounts';
import { ActivityService } from '@/services/activity.service';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`login:customer:${ip}`, 15, 300);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: `Too many login attempts. Please wait ${rate.retryAfterSeconds}s.`,
          },
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0].message,
          },
        },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const isEmail = identifier.includes('@');
    const normalizedDigits = !isEmail ? normalizeIndianPhone(identifier) : '';
    const normalizedE164 = !isEmail ? formatIndianPhoneE164(identifier) : '';

    let safeUser: {
      id: string;
      email: string;
      name: string;
      phone: string | null;
      avatar: string | null;
      role: string;
      sellerId?: string;
      createdAt: string;
      updatedAt: string;
    } | null = null;

    let dbChecked = false;
    if (!isDatabaseRecentlyOffline()) {
      try {
        const dbUser = isEmail
          ? await prisma.user.findUnique({
              where: { email: identifier.toLowerCase().trim() },
              include: { sellerProfile: true },
            })
          : await prisma.user.findFirst({
              where: {
                OR: [
                  { phone: normalizedE164 },
                  { phone: normalizedDigits },
                  { phone: { contains: normalizedDigits } },
                ],
              },
              include: { sellerProfile: true },
            });

        dbChecked = true;
        if (dbUser && verifyPassword(password, dbUser.password)) {
          await prisma.user.update({
            where: { id: dbUser.id },
            data: { lastLoginAt: new Date() },
          });
          safeUser = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name,
            phone: dbUser.phone,
            avatar: dbUser.avatar,
            role: dbUser.role,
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

    // Fallback to verified demo accounts only when DB is offline/unseeded
    if (!safeUser && !dbChecked) {
      const demo = findDemoAccount(identifier, normalizedDigits);
      if (demo && verifyPassword(password, demo.passwordHash)) {
        safeUser = {
          id: demo.id,
          email: demo.email,
          name: demo.name,
          phone: demo.phone,
          avatar: null,
          role: demo.role,
          sellerId: demo.sellerId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    if (!safeUser) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email/mobile number or password.',
          },
        },
        { status: 401 }
      );
    }

    const token = await generateSessionToken({
      id: safeUser.id,
      email: safeUser.email,
      name: safeUser.name,
      role: safeUser.role,
      workspace: safeUser.role,
      sellerId: safeUser.sellerId,
    });

    await ActivityService.logActivity({
      actorId: safeUser.id,
      actorName: safeUser.name,
      actorRole: safeUser.role,
      action: 'USER_LOGIN',
      module: 'AUTH',
      details: `Authenticated via ${isEmail ? 'email' : 'mobile'}`,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Login successful',
      user: safeUser,
      token,
      data: {
        user: safeUser,
        token,
      },
    });

    setAuthCookie(response, token);
    return response;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message: 'Authentication failed',
        },
      },
      { status: 500 }
    );
  }
}
