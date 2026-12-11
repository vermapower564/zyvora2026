import { NextResponse } from 'next/server';
import { ActivityService } from '@/services/activity.service';
import { getSessionFromRequest, isAdminRole } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        { status: 401 }
      );
    }
    if (!isAdminRole(session.role)) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Admin access required' } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const actorRole = searchParams.get('actorRole') || undefined;
    const actorId = searchParams.get('actorId') || undefined;
    const moduleName = searchParams.get('module') || undefined;

    const activities = await ActivityService.getActivities({
      actorRole,
      actorId,
      module: moduleName,
    });

    return NextResponse.json({
      success: true,
      data: activities,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Failed to fetch activity logs' },
      },
      { status: 500 }
    );
  }
}
