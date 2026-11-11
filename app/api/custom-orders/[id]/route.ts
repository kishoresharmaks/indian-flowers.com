import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import CustomOrder from '@/models/CustomOrder';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';
import { hasModulePermission } from '@/lib/adminModules';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { module: 'customOrders' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { id } = params;
    const body = await request.json();

    if (body.invoiceId !== undefined || body.invoiceNumber !== undefined) {
      if (!hasModulePermission(auth.actor, 'billing')) {
        const billingAuth = await requireAdminPermission(request, { module: 'billing' });
        if (!billingAuth?.ok) return billingAuth?.response ?? unauthenticatedResponse();
      }
    }

    const allowedUpdates: any = {};
    if (body.status) allowedUpdates.status = body.status;
    if (body.adminNotes !== undefined) allowedUpdates.adminNotes = body.adminNotes;
    if (body.invoiceId !== undefined) allowedUpdates.invoiceId = body.invoiceId;
    if (body.invoiceNumber !== undefined) allowedUpdates.invoiceNumber = body.invoiceNumber;

    const updated = await CustomOrder.findByIdAndUpdate(
      id,
      { $set: allowedUpdates },
      { new: true }
    );

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Custom order inquiry not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to update custom order' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { module: 'customOrders' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { id } = params;

    const deleted = await CustomOrder.findByIdAndDelete(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, message: 'Custom order inquiry not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, message: 'Inquiry deleted successfully' });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to delete custom order' },
      { status: 500 }
    );
  }
}
