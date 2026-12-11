import { NextResponse } from 'next/server';
import { registerCustomerSchema } from '@/lib/validations';
import { generateSessionToken, hashPassword, setAuthCookie } from '@/lib/auth';
import { UserRole } from '@/constants/roles';
import { formatIndianPhoneE164, normalizeIndianPhone } from '@/lib/utils';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendWelcomeEmail } from '@/lib/mailer';
import { ActivityService } from '@/services/activity.service';
import { upsertFallbackAccount } from '@/lib/demo-accounts';
import { isDatabaseRecentlyOffline, markDatabaseOffline } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit(`register:customer:${ip}`, 10, 900);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many registration attempts. Please try again in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerCustomerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { name, email, password, phone } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();
    const normalizedE164 = formatIndianPhoneE164(phone);
    const phoneDigits = normalizeIndianPhone(phone);
    const passwordHash = hashPassword(password);

    let createdUser: {
      id: string;
      email: string;
      name: string;
      phone: string;
      role: string;
      createdAt: string;
      updatedAt: string;
    };

    if (!isDatabaseRecentlyOffline()) {
      try {
        const existing = await prisma.user.findFirst({
          where: {
            OR: [
              { email: normalizedEmail },
              { phone: normalizedE164 },
              { phone: phoneDigits },
            ],
          },
        });

        if (existing) {
          return NextResponse.json(
            { error: 'An account with this email or mobile number already exists.' },
            { status: 409 }
          );
        }

        const dbUser = await prisma.$transaction(async (tx) => {
          const u = await tx.user.create({
            data: {
              email: normalizedEmail,
              name: name.trim(),
              phone: normalizedE164,
              password: passwordHash,
              role: UserRole.CUSTOMER,
            },
          });

          await tx.notification.create({
            data: {
              userId: u.id,
              title: 'Welcome to ZYVORA!',
              message: 'Use welcome code WELCOMEZYVORA for ₹200 OFF on your first order above ₹999.',
              type: 'SUCCESS',
              link: '/products',
            },
          });

          await tx.coupon.upsert({
            where: { code: 'WELCOMEZYVORA' },
            update: {},
            create: {
              code: 'WELCOMEZYVORA',
              discountType: 'FIXED',
              discountValue: 200,
              minSpend: 999,
              expiryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
              active: true,
            },
          });

          return u;
        });

        createdUser = {
          id: dbUser.id,
          email: dbUser.email,
          name: dbUser.name,
          phone: dbUser.phone || normalizedE164,
          role: dbUser.role,
          createdAt: dbUser.createdAt.toISOString(),
          updatedAt: dbUser.updatedAt.toISOString(),
        };
      } catch {
        markDatabaseOffline();
      }
    }

    if (!createdUser!) {
      createdUser = {
        id: `usr_${Date.now()}`,
        email: normalizedEmail,
        name: name.trim(),
        phone: normalizedE164,
        role: UserRole.CUSTOMER,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      upsertFallbackAccount({
        id: createdUser.id,
        email: createdUser.email,
        phone: createdUser.phone,
        name: createdUser.name,
        role: createdUser.role,
        passwordHash,
      });
    }

    const token = await generateSessionToken({
      id: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
      role: createdUser.role,
      workspace: createdUser.role,
    });

    await ActivityService.logActivity({
      actorId: createdUser.id,
      actorName: createdUser.name,
      actorRole: UserRole.CUSTOMER,
      action: 'CUSTOMER_REGISTERED',
      module: 'AUTH',
      details: 'Customer account created with welcome offer WELCOMEZYVORA',
    });

    // Fire welcome email if SMTP configured
    await sendWelcomeEmail({
      to: createdUser.email,
      name: createdUser.name,
      couponCode: 'WELCOMEZYVORA',
    });

    const response = NextResponse.json(
      {
        success: true,
        message: 'Account registered successfully',
        user: createdUser,
        token,
        welcomeCoupon: {
          code: 'WELCOMEZYVORA',
          discount: '₹200 OFF on your first purchase above ₹999',
        },
      },
      { status: 201 }
    );

    setAuthCookie(response, token);
    return response;
  } catch {
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
