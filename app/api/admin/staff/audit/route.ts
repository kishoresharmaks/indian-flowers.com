import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import AdminAuditLog, { AUDIT_MODULES } from '@/models/AdminAuditLog';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireAdminPermission(request, { adminOnly: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '25', 10) || 25;
    const limit = Math.min(100, Math.max(1, rawLimit));

    const query: Record<string, unknown> = {};
    const actorId = searchParams.get('actorId')?.trim();
    const mod = searchParams.get('module')?.trim();
    const action = searchParams.get('action')?.trim();

    if (actorId) query.actorId = actorId;
    if (mod && (AUDIT_MODULES as readonly string[]).includes(mod)) {
      query.module = mod;
    }
    if (action) query.action = action;

    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      AdminAuditLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AdminAuditLog.countDocuments(query),
    ]);

    return NextResponse.json(
      {
        success: true,
        data: logs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to load audit logs' },
      { status: 500 }
    );
  }
}
