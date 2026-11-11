import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectToDatabase from '@/lib/db';
import AdminUser from '@/models/AdminUser';
import {
  getRootEnvAdminPassword,
  requireAdminPermission,
  setPosUnlockCookie,
  signPosUnlockToken,
  unauthenticatedResponse,
} from '@/lib/authCheck';
import { getClientIp, checkCompositeRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import { ADMIN_AUTH_ERROR_CODES } from '@/lib/adminConstants';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, { anyOf: ['pos', 'billing'] });
    if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

    const { actor } = auth;
    const ip = getClientIp(request);
    const { allowed, retryAfterSeconds } = checkCompositeRateLimit(
      'verify-pass',
      ip,
      actor.id,
      5,
      30,
      60 * 1000
    );
    if (!allowed) {
      return rateLimitResponse(retryAfterSeconds);
    }

    const body = await request.json().catch(() => ({}));
    const password = typeof body.password === 'string' ? body.password : '';

    if (!password) {
      return NextResponse.json(
        { success: false, message: 'Password is required' },
        { status: 400 }
      );
    }

    let matched = false;

    if (actor.isRootAdmin) {
      const envPass = getRootEnvAdminPassword();
      if (envPass && password === envPass) {
        matched = true;
      } else if (actor.id !== 'admin-env') {
        await connectToDatabase();
        const rootDoc: any = await AdminUser.findById(actor.id).select('+passwordHash').lean();
        if (rootDoc?.passwordHash) {
          matched = await bcrypt.compare(password, rootDoc.passwordHash);
        }
      }
    } else {
      await connectToDatabase();
      const dbUser: any = await AdminUser.findById(actor.id).select('+passwordHash isActive').lean();
      if (dbUser && dbUser.isActive !== false && dbUser.passwordHash) {
        matched = await bcrypt.compare(password, dbUser.passwordHash);
      }
    }

    if (!matched) {
      return NextResponse.json(
        {
          success: false,
          code: ADMIN_AUTH_ERROR_CODES.INVALID_SECONDARY_PASSWORD,
          message: 'Invalid password. Access denied.',
        },
        { status: 403 }
      );
    }

    const unlockToken = signPosUnlockToken({ id: actor.id, tokenVersion: actor.tokenVersion });
    const response = NextResponse.json({
      success: true,
      message: 'Password verified',
      posUnlocked: true,
    });
    setPosUnlockCookie(response, unlockToken, request);
    return response;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
