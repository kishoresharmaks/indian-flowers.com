import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import ExpenseCategory from '@/models/ExpenseCategory';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(req, { module: 'billing', requirePosUnlock: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  try {
    await connectToDatabase();
    let categories = await ExpenseCategory.find().sort({ name: 1 }).lean();

    // Auto-seed default expense categories if empty
    if (categories.length === 0) {
      const defaults = [
        { name: 'Rent', description: 'Store & warehouse rent' },
        { name: 'Electricity & Utilities', description: 'Power and cold-storage refrigeration bills' },
        { name: 'Logistics & Transport', description: 'Overnight floral air cargo & FedEx priority shipping' },
        { name: 'Packaging Supplies', description: 'Insulated thermal boxes, hydration gel packs, floral wraps' },
        { name: 'Labor & Salary', description: 'Staff wages & florist garland artisan payouts' },
        { name: 'Maintenance & Repairs', description: 'Refrigeration & floral cold-room upkeep' },
      ];
      await ExpenseCategory.insertMany(defaults);
      categories = await ExpenseCategory.find().sort({ name: 1 }).lean();
    }

    return NextResponse.json({ success: true, data: categories });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminPermission(req, { module: 'billing', requirePosUnlock: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  try {
    await connectToDatabase();
    const body = await req.json();

    if (!body.name) {
      return NextResponse.json({ success: false, message: 'Category name required.' }, { status: 400 });
    }

    const cat = await ExpenseCategory.create({
      name: body.name.trim(),
      description: body.description || '',
    });

    return NextResponse.json({ success: true, data: cat }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
