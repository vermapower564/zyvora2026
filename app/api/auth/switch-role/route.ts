import { NextResponse } from 'next/server';
import {
  generateSessionToken,
  getAuthorizedWorkspaces,
  getSessionFromRequest,
  setAuthCookie,
} from '@/lib/auth';
import { UserRole } from '@/constants/roles';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required to switch workspace.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { targetRole } = body as { targetRole?: string };

    if (!targetRole || !Object.values(UserRole).includes(targetRole as UserRole)) {
      return NextResponse.json({ error: 'Invalid workspace role requested' }, { status: 400 });
    }

    let trueRole = session.role;
    let userEmail = session.email;
    let userName = session.name;
    let sellerId = session.sellerId;
    let hasSellerProfile = !!sellerId || trueRole === 'SELLER';

    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: session.id },
        include: { sellerProfile: true },
      });

      if (dbUser) {
        trueRole = dbUser.role;
        userEmail = dbUser.email;
        userName = dbUser.name;
        sellerId = dbUser.sellerProfile?.id;
        hasSellerProfile = !!dbUser.sellerProfile || dbUser.role === 'SELLER';
      }
    } catch {
      // Fallback to signed token claims when DB is offline
    }

    const allowedWorkspaces = getAuthorizedWorkspaces(trueRole, hasSellerProfile);
    if (!allowedWorkspaces.includes(targetRole)) {
      return NextResponse.json(
        { error: 'Forbidden: You are not authorized for this workspace.' },
        { status: 403 }
      );
    }

    const newToken = await generateSessionToken({
      id: session.id,
      email: userEmail,
      name: userName,
      role: trueRole,
      workspace: targetRole,
      sellerId,
    });

    const updatedUser = {
      id: session.id,
      email: userEmail,
      name: userName,
      role: trueRole,
      workspace: targetRole,
      createdAt: new Date(session.iat * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const response = NextResponse.json({
      success: true,
      message: `Workspace switched to ${targetRole}`,
      user: updatedUser,
      workspace: targetRole,
      authorizedWorkspaces: allowedWorkspaces,
      token: newToken,
    });

    setAuthCookie(response, newToken);
    return response;
  } catch {
    return NextResponse.json({ error: 'Failed to switch workspace' }, { status: 500 });
  }
}
