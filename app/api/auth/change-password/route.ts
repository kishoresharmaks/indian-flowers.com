import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectToDatabase from '@/lib/db';
import AdminUser from '@/models/AdminUser';
import {
  clearPosUnlockCookie,
  coalesceAdminUserRecord,
  isRootOwnerEmail,
  requireAdminPermission,
  setAdminAuthCookies,
  signAdminSessionToken,
  unauthenticatedResponse,
} from '@/lib/authCheck';
import { getClientIp, checkCompositeRateLimit, rateLimitResponse } from '@/lib/rateLimit';
import {
  ADMIN_AUTH_ERROR_CODES,
  BCRYPT_COST,
  validatePasswordStrength,
} from '@/lib/adminConstants';
import { recordAdminAudit } from '@/lib/adminAudit';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, {});
    if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

    const { actor } = auth;

    if (actor.isRootAdmin || actor.id === 'admin-env' || isRootOwnerEmail(actor.email)) {
      return NextResponse.json(
        {
          success: false,
          code: ADMIN_AUTH_ERROR_CODES.FORBIDDEN_ROOT_OWNER,
          message:
            'The root environment administrator password cannot be changed here. Update ADMIN_PASSWORD in your environment configuration.',
        },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const { allowed, retryAfterSeconds } = checkCompositeRateLimit(
      'change-password',
      ip,
      actor.id,
      5,
      20,
      15 * 60 * 1000
    );
    if (!allowed) {
      return rateLimitResponse(retryAfterSeconds);
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword) {
      return NextResponse.json(
        { success: false, message: 'Current password is required.' },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      return NextResponse.json(
        { success: false, message: strength.message },
        { status: 400 }
      );
    }

    if (newPassword === currentPassword) {
      return NextResponse.json(
        { success: false, message: 'New password must differ from your current password.' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const userDoc: any = await AdminUser.findById(actor.id).select('+passwordHash name email role permissions isActive tokenVersion');

    if (!userDoc || userDoc.isActive === false || !userDoc.passwordHash) {
      return NextResponse.json(
        { success: false, message: 'Account not found or inactive.' },
        { status: 404 }
      );
    }

    const isCurrentValid = await bcrypt.compare(currentPassword, userDoc.passwordHash);
    if (!isCurrentValid) {
      return NextResponse.json(
        { success: false, message: 'Current password is incorrect.' },
        { status: 400 }
      );
    }

    const salt = await bcrypt.genSalt(BCRYPT_COST);
    userDoc.passwordHash = await bcrypt.hash(newPassword, salt);
    userDoc.tokenVersion = (typeof userDoc.tokenVersion === 'number' ? userDoc.tokenVersion : 0) + 1;
    await userDoc.save();

    const normalized = coalesceAdminUserRecord(userDoc);
    const freshToken = signAdminSessionToken(
      {
        sub: normalized.id,
        email: normalized.email,
        name: normalized.name,
        role: normalized.role,
        tokenVersion: normalized.tokenVersion,
        isRootAdmin: false,
      },
      '7d'
    );

    await recordAdminAudit({
      req: request,
      actor,
      action: 'auth.password_changed',
      module: 'auth',
      targetId: actor.id,
      summary: `User ${actor.email} changed their own password; tokenVersion incremented to ${normalized.tokenVersion}.`,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Password updated successfully.',
    });
    setAdminAuthCookies(response, freshToken, request);
    clearPosUnlockCookie(response, request);
    return response;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to change password.' },
      { status: 500 }
    );
  }
}
