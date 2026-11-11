import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db';
import AdminUser from '@/models/AdminUser';
import {
  coalesceAdminUserRecord,
  isRootOwnerEmail,
  requireAdminPermission,
  unauthenticatedResponse,
} from '@/lib/authCheck';
import { normalizeAssignablePermissions } from '@/lib/adminModules';
import { BCRYPT_COST, validatePasswordStrength } from '@/lib/adminConstants';
import { recordAdminAudit } from '@/lib/adminAudit';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { adminOnly: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    const { id } = params;
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { success: false, message: 'Invalid user ID.' },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));

    if (body.role !== undefined) {
      return NextResponse.json(
        { success: false, message: 'Account role cannot be modified after creation.' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const targetDoc: any = await AdminUser.findById(id).select(
      'name email role permissions isActive tokenVersion lastLoginAt createdAt updatedAt'
    );

    if (!targetDoc) {
      return NextResponse.json(
        { success: false, message: 'Account not found.' },
        { status: 404 }
      );
    }

    const normalized = coalesceAdminUserRecord(targetDoc);
    const targetIsRoot = normalized.isRootAdmin || isRootOwnerEmail(normalized.email);

    if (targetIsRoot) {
      if (body.isActive === false || body.newPassword !== undefined || body.password !== undefined) {
        return NextResponse.json(
          {
            success: false,
            message: 'The root environment administrator cannot be deactivated or have its password reset here.',
          },
          { status: 409 }
        );
      }
    }

    if (String(targetDoc._id) === auth.actor.id && body.isActive === false) {
      return NextResponse.json(
        { success: false, message: 'You cannot deactivate your own active administrator account.' },
        { status: 409 }
      );
    }

    const changes: string[] = [];
    let actionType = 'staff.updated';
    let shouldBumpTokenVersion = false;

    if (typeof body.name === 'string') {
      const cleanName = body.name.trim().slice(0, 120);
      if (!cleanName) {
        return NextResponse.json(
          { success: false, message: 'Name cannot be empty.' },
          { status: 400 }
        );
      }
      if (cleanName !== (targetDoc.name || '')) {
        targetDoc.name = cleanName;
        changes.push(`name="${cleanName}"`);
      }
    }

    if (body.permissions !== undefined) {
      if (normalized.role === 'admin') {
        return NextResponse.json(
          { success: false, message: 'Administrator accounts always have access to all modules.' },
          { status: 400 }
        );
      }
      const permCheck = normalizeAssignablePermissions(body.permissions);
      if (permCheck.invalid.length > 0) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid or admin-only permissions supplied: ${permCheck.invalid.join(', ')}`,
          },
          { status: 400 }
        );
      }
      targetDoc.permissions = permCheck.valid;
      changes.push(`permissions=[${permCheck.valid.join(', ')}]`);
    }

    if (typeof body.isActive === 'boolean' && body.isActive !== normalized.isActive) {
      targetDoc.isActive = body.isActive;
      changes.push(`isActive=${body.isActive}`);
      actionType = 'staff.status_toggled';
      if (!body.isActive) {
        shouldBumpTokenVersion = true;
      }
    }

    const nextPasswordRaw =
      typeof body.newPassword === 'string'
        ? body.newPassword
        : typeof body.password === 'string'
        ? body.password
        : undefined;

    if (nextPasswordRaw !== undefined) {
      const strength = validatePasswordStrength(nextPasswordRaw);
      if (!strength.valid) {
        return NextResponse.json(
          { success: false, message: strength.message },
          { status: 400 }
        );
      }
      const salt = await bcrypt.genSalt(BCRYPT_COST);
      targetDoc.passwordHash = await bcrypt.hash(nextPasswordRaw, salt);
      shouldBumpTokenVersion = true;
      actionType = 'staff.password_reset';
      changes.push('password=updated');
    }

    if (shouldBumpTokenVersion) {
      targetDoc.tokenVersion = normalized.tokenVersion + 1;
      changes.push(`tokenVersion=${targetDoc.tokenVersion}`);
    }

    if (changes.length === 0) {
      return NextResponse.json(
        { success: false, message: 'No valid changes provided.' },
        { status: 400 }
      );
    }

    if (!targetDoc.role) {
      targetDoc.role = normalized.role;
    }

    await targetDoc.save();

    await recordAdminAudit({
      req: request,
      actor: auth.actor,
      action: actionType,
      module: 'staff',
      targetId: String(targetDoc._id),
      summary: `Updated account ${normalized.email}: ${changes.join('; ')}.`,
    });

    const updatedNormalized = coalesceAdminUserRecord(targetDoc);

    return NextResponse.json({
      success: true,
      message: 'Account updated successfully.',
      data: {
        _id: updatedNormalized.id,
        id: updatedNormalized.id,
        name: updatedNormalized.name,
        email: updatedNormalized.email,
        role: updatedNormalized.role,
        permissions: updatedNormalized.permissions,
        isActive: updatedNormalized.isActive,
        tokenVersion: updatedNormalized.tokenVersion,
        isRootAdmin: updatedNormalized.isRootAdmin,
        lastLoginAt: targetDoc.lastLoginAt || null,
        createdAt: targetDoc.createdAt || null,
        updatedAt: targetDoc.updatedAt || null,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to update staff account' },
      { status: 500 }
    );
  }
}
