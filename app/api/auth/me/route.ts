import { NextResponse } from 'next/server';
import { getSessionFromRequest, getAuthorizedWorkspaces } from '@/lib/auth';
import { isDatabaseRecentlyOffline, markDatabaseOffline, prisma } from '@/lib/prisma';
import { findFallbackAccountById } from '@/lib/demo-accounts';

export async function GET(request: Request) {
  const session = await getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }

  let hasSellerProfile = !!session.sellerId || session.role === 'SELLER';
  let dbProfile: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    avatar: string | null;
    role: string;
    emailVerifiedAt: string | null;
    phoneVerifiedAt: string | null;
    passwordChangedAt: string | null;
    createdAt: string;
    updatedAt: string;
  } | null = null;

  if (!isDatabaseRecentlyOffline()) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.id },
        include: { sellerProfile: true },
      });
      if (dbUser) {
        hasSellerProfile = !!dbUser.sellerProfile || dbUser.role === 'SELLER';
        dbProfile = {
          id: dbUser.id,
          email: dbUser.email,
          name: dbUser.name,
          phone: dbUser.phone,
          avatar: dbUser.avatar,
          role: dbUser.role,
          emailVerifiedAt: dbUser.emailVerifiedAt?.toISOString() || null,
          phoneVerifiedAt: dbUser.phoneVerifiedAt?.toISOString() || null,
          passwordChangedAt: dbUser.passwordChangedAt?.toISOString() || null,
          createdAt: dbUser.createdAt.toISOString(),
          updatedAt: dbUser.updatedAt.toISOString(),
        };
      }
    } catch {
      markDatabaseOffline();
    }
  }

  const fallbackProfile = !dbProfile ? findFallbackAccountById(session.id) : undefined;
  const role = dbProfile?.role || fallbackProfile?.role || session.role;
  const authorizedWorkspaces = getAuthorizedWorkspaces(role, hasSellerProfile);

  return NextResponse.json({
    authenticated: true,
    user: dbProfile || {
      id: session.id,
      email: fallbackProfile?.email || session.email,
      name: fallbackProfile?.name || session.name,
      phone: fallbackProfile?.phone || null,
      avatar: fallbackProfile?.avatar || null,
      emailVerifiedAt: fallbackProfile?.emailVerifiedAt || null,
      passwordChangedAt: fallbackProfile?.passwordChangedAt || null,
      role,
      workspace: session.workspace || role,
      createdAt: new Date(session.iat * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    },
    workspace: session.workspace || role,
    authorizedWorkspaces,
  });
}
