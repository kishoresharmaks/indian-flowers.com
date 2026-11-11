import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import Expense from '@/models/Expense';
import { generateDocPrefix, generateNextDocNumber } from '@/lib/billingUtils';
import {
  formatActorLabel,
  requireAdminPermission,
  unauthenticatedResponse,
} from '@/lib/authCheck';
import { recordAdminAudit } from '@/lib/adminAudit';

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(req, { module: 'billing', requirePosUnlock: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');

    const filter: any = {};
    if (category && category !== 'All') {
      const escaped = category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.categoryName = { $regex: new RegExp(`^${escaped}$`, 'i') };
    }

    const expenses = await Expense.find(filter).sort({ date: -1 }).lean();
    return NextResponse.json({ success: true, data: expenses });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminPermission(req, { module: 'billing', requirePosUnlock: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  const actorLabel = formatActorLabel(auth.actor);

  try {
    await connectToDatabase();
    const body = await req.json();

    const { categoryName, title, amount } = body;
    if (!categoryName || !title || !amount || Number(amount) <= 0) {
      return NextResponse.json(
        { success: false, message: 'Category, title, and valid amount required.' },
        { status: 400 }
      );
    }

    const prefix = generateDocPrefix('EXPENSE');
    const expenseNumber = await generateNextDocNumber(Expense, prefix, 'expenseNumber');

    const expense = await Expense.create({
      expenseNumber,
      categoryName,
      title,
      amount: Number(amount),
      paymentMode: body.paymentMode || 'CASH',
      paidTo: body.paidTo || '',
      referenceNo: body.referenceNo || '',
      notes: body.notes || '',
      date: body.date ? new Date(body.date) : new Date(),
      createdBy: actorLabel,
    });

    await recordAdminAudit({
      req,
      actor: auth.actor,
      action: 'expense.created',
      module: 'billing',
      targetId: expenseNumber,
      summary: `Recorded expense ${expenseNumber}: ${title} ($${Number(amount).toFixed(2)})`,
    });

    return NextResponse.json({ success: true, data: expense }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminPermission(req, { module: 'billing', requirePosUnlock: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, message: 'Expense ID required.' }, { status: 400 });
    }

    const deleted = await Expense.findByIdAndDelete(id);
    if (deleted) {
      await recordAdminAudit({
        req,
        actor: auth.actor,
        action: 'expense.deleted',
        module: 'billing',
        targetId: deleted.expenseNumber || id,
        summary: `Deleted expense ${deleted.expenseNumber || id}`,
      });
    }
    return NextResponse.json({ success: true, message: 'Expense deleted successfully.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

