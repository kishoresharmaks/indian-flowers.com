import { NextRequest, NextResponse } from 'next/server';
import {
  clearAdminAuthCookies,
  resolveAdminSession,
  verifyPosUnlockForActor,
} from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const result = await resolveAdminSession(request);

    if (!result.ok) {
      const response = NextResponse.json(
        {
          authenticated: false,
          code: result.code,
          message: result.message,
          requestId: result.requestId,
        },
        {
          status: result.status,
          headers: {
            Vary: 'Cookie',
            'Cache-Control': 'private, no-store',
            'x-request-id': result.requestId,
          },
        }
      );
      if (result.status === 401) {
        clearAdminAuthCookies(response, request);
      }
      return response;
    }

    const { actor } = result;
    const posUnlocked = verifyPosUnlockForActor(request, actor);

    return NextResponse.json(
      {
        authenticated: true,
        posUnlocked,
        user: {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
          permissions: actor.permissions,
          isActive: actor.isActive,
          isRootAdmin: actor.isRootAdmin,
        },
      },
      {
        status: 200,
        headers: {
          Vary: 'Cookie',
          'Cache-Control': 'private, no-store',
          'x-request-id': actor.requestId,
        },
      }
    );
  } catch {
    return NextResponse.json(
      { authenticated: false, message: 'Failed to resolve session' },
      {
        status: 500,
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  }
}
