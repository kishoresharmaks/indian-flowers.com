import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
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

export async function GET(request: NextRequest) {
  const auth = await requireAdminPermission(request, { adminOnly: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const docs = await AdminUser.find({})
      .select('name email role permissions isActive tokenVersion lastLoginAt createdAt updatedAt')
      .sort({ role: 1, createdAt: -1 })
      .lean();

    const users = docs.map((doc: any) => {
      const normalized = coalesceAdminUserRecord(doc);
      return {
        _id: normalized.id,
        id: normalized.id,
        name: normalized.name,
        email: normalized.email,
        role: normalized.role,
        permissions: normalized.permissions,
        isActive: normalized.isActive,
        tokenVersion: normalized.tokenVersion,
        isRootAdmin: normalized.isRootAdmin,
        lastLoginAt: doc.lastLoginAt || null,
        createdAt: doc.createdAt || null,
        updatedAt: doc.updatedAt || null,
      };
    });

    return NextResponse.json(
      { success: true, data: users },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch staff members' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminPermission(request, { adminOnly: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const rawPermissions = body.permissions === undefined ? [] : body.permissions;

    if (!name) {
      return NextResponse.json(
        { success: false, message: 'Staff full name is required.' },
        { status: 400 }
      );
    }

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: 'A valid staff email address is required.' },
        { status: 400 }
      );
    }

    if (isRootOwnerEmail(email)) {
      return NextResponse.json(
        {
          success: false,
          message: 'This email belongs to the root environment administrator and cannot be created as a staff user.',
        },
        { status: 409 }
      );
    }

    const strength = validatePasswordStrength(password);
    if (!strength.valid) {
      return NextResponse.json(
        { success: false, message: strength.message },
        { status: 400 }
      );
    }

    const permCheck = normalizeAssignablePermissions(rawPermissions);
    if (permCheck.invalid.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid or admin-only permissions supplied: ${permCheck.invalid.join(', ')}`,
        },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const existing = await AdminUser.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { success: false, message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const salt = await bcrypt.genSalt(BCRYPT_COST);
    const passwordHash = await bcrypt.hash(password, salt);

    const created = await AdminUser.create({
      name,
      email,
      passwordHash,
      role: 'staff',
      permissions: permCheck.valid,
      isActive: true,
      tokenVersion: 0,
    });

    await recordAdminAudit({
      req: request,
      actor: auth.actor,
      action: 'staff.created',
      module: 'staff',
      targetId: String(created._id),
      summary: `Created staff account ${email} with permissions: ${permCheck.valid.join(', ') || 'none'}.`,
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Staff account created successfully.',
        data: {
          _id: String(created._id),
          id: String(created._id),
          name: created.name,
          email: created.email,
          role: 'staff',
          permissions: permCheck.valid,
          isActive: true,
          tokenVersion: 0,
          isRootAdmin: false,
          createdAt: created.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to create staff account' },
      { status: 500 }
    );
  }
}
