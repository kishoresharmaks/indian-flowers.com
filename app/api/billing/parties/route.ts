import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import Party from '@/models/Party';
import Order from '@/models/Order';
import SaleDocument from '@/models/SaleDocument';
import PurchaseDocument from '@/models/PurchaseDocument';
import PaymentTransaction from '@/models/PaymentTransaction';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';
import { hasModulePermission } from '@/lib/adminModules';

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(req, {
    anyOf: ['billing', 'pos'],
    requirePosUnlock: true,
  });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  const hasBilling = hasModulePermission(auth.actor, 'billing');

  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const q = searchParams.get('q')?.trim() || '';

    // POS-only staff: read-only customer directory lookup (no VENDOR, no Order sync, no ledger balances)
    if (!hasBilling) {
      if (type === 'VENDOR') {
        const billingCheck = await requireAdminPermission(req, { module: 'billing' });
        if (!billingCheck?.ok) return billingCheck?.response ?? unauthenticatedResponse();
      }

      const posConditions: any[] = [
        { name: { $ne: 'Walk-in Guest' } },
        { phone: { $ne: '0000000000' } },
        { partyType: { $in: ['CUSTOMER', 'BOTH'] } },
      ];
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        posConditions.push({
          $or: [{ name: regex }, { phone: regex }, { email: regex }],
        });
      }

      const customerLookup = await Party.find({ $and: posConditions })
        .select('_id name phone email address partyType')
        .sort({ name: 1 })
        .limit(200)
        .lean();

      return NextResponse.json({ success: true, data: customerLookup });
    }

    // Auto-sync real customers from Order & SaleDocument into Party collection (excluding Walk-in Guest & 0000000000)
    try {
      const orders = await Order.find({
        customerName: { $nin: ['Walk-in Guest', '', null] },
        customerPhone: { $nin: ['0000000000', '', null] },
      }).lean();

      const saleDocs = await SaleDocument.find({
        customerName: { $nin: ['Walk-in Guest', '', null] },
        customerPhone: { $nin: ['0000000000', '', null] },
      }).lean();

      const customerMap = new Map();

      for (const ord of orders) {
        if (ord.customerPhone && ord.customerPhone !== '0000000000' && ord.customerName !== 'Walk-in Guest') {
          const emailVal = (ord.customerEmail || '').trim();
          customerMap.set(ord.customerPhone.trim(), {
            name: ord.customerName.trim(),
            phone: ord.customerPhone.trim(),
            email: emailVal === 'pos@beeshubfarmland.com' || emailVal === 'pos@indian-flowers.com' ? '' : emailVal,
            address: ord.shippingAddress || '',
          });
        }
      }

      for (const doc of saleDocs) {
        if (doc.customerPhone && doc.customerPhone !== '0000000000' && doc.customerName !== 'Walk-in Guest') {
          const emailVal = (doc.customerEmail || '').trim();
          customerMap.set(doc.customerPhone.trim(), {
            name: doc.customerName.trim(),
            phone: doc.customerPhone.trim(),
            email: emailVal === 'pos@beeshubfarmland.com' || emailVal === 'pos@indian-flowers.com' ? '' : emailVal,
            address: doc.billingAddress || '',
          });
        }
      }

      for (const [phone, cust] of customerMap.entries()) {
        await Party.findOneAndUpdate(
          { phone },
          {
            $setOnInsert: {
              partyType: 'CUSTOMER',
              name: cust.name,
              phone: cust.phone,
              email: cust.email,
              address: cust.address,
              openingBalance: 0,
              currentBalance: 0,
            },
          },
          { upsert: true, new: true }
        );
      }
    } catch (syncErr) {
      console.error('Party auto-sync warning:', syncErr);
    }

    const query: any = {
      name: { $ne: 'Walk-in Guest' },
      phone: { $ne: '0000000000' },
    };
    if (type) {
      query.$or = [{ partyType: type }, { partyType: 'BOTH' }];
    }

    const rawParties = await Party.find(query).sort({ name: 1 }).lean();

    // Recalculate exact live currentBalance for each party from SaleDocument, PurchaseDocument & unlinked Payment records
    const partiesWithLiveBalance = await Promise.all(
      rawParties.map(async (party: any) => {
        let liveBalance = Number(party.openingBalance || 0);

        // If Customer or Both: check SaleDocument
        if (party.partyType === 'CUSTOMER' || party.partyType === 'BOTH') {
          const saleDocs = await SaleDocument.find({
            status: { $in: ['Active', 'Completed'] },
            $or: [{ partyId: String(party._id) }, { customerPhone: party.phone }],
          }).lean();

          for (const doc of saleDocs) {
            if (doc.docType === 'SALE_INVOICE') {
              liveBalance += Number(doc.balanceAmount || 0);
            } else if (doc.docType === 'SALE_RETURN') {
              liveBalance -= Number(doc.grandTotal || 0);
            }
          }

          // Unlinked PAYMENT_IN transactions (direct payments against customer balance without docId)
          const unlinkedPaymentsIn = await PaymentTransaction.find({
            paymentType: 'PAYMENT_IN',
            partyId: String(party._id),
            $or: [{ docId: '' }, { docId: null }, { docId: { $exists: false } }],
          }).lean();

          for (const p of unlinkedPaymentsIn) {
            liveBalance -= Number(p.amount || 0);
          }
        }

        // If Vendor or Both: check PurchaseDocument
        if (party.partyType === 'VENDOR' || party.partyType === 'BOTH') {
          const purDocs = await PurchaseDocument.find({
            status: { $in: ['Active', 'Completed'] },
            $or: [{ vendorId: String(party._id) }, { vendorPhone: party.phone }],
          }).lean();

          for (const doc of purDocs) {
            if (doc.docType === 'PURCHASE_BILL') {
              // Negative = payables (we owe vendor)
              liveBalance -= Number(doc.balanceAmount || 0);
            } else if (doc.docType === 'PURCHASE_RETURN') {
              liveBalance += Number(doc.grandTotal || 0);
            }
          }

          // Unlinked PAYMENT_OUT transactions (direct payouts to vendor without docId)
          const unlinkedPaymentsOut = await PaymentTransaction.find({
            paymentType: 'PAYMENT_OUT',
            partyId: String(party._id),
            $or: [{ docId: '' }, { docId: null }, { docId: { $exists: false } }],
          }).lean();

          for (const p of unlinkedPaymentsOut) {
            liveBalance += Number(p.amount || 0);
          }
        }

        return {
          ...party,
          currentBalance: liveBalance,
        };
      })
    );

    return NextResponse.json({ success: true, data: partiesWithLiveBalance });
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

    if (!body.name || !body.phone) {
      return NextResponse.json(
        { success: false, message: 'Name and Phone are required.' },
        { status: 400 }
      );
    }

    const party = await Party.create({
      partyType: body.partyType || 'CUSTOMER',
      name: body.name,
      phone: body.phone,
      email: body.email || '',
      address: body.address || '',
      gstin: body.gstin || '',
      openingBalance: Number(body.openingBalance || 0),
      currentBalance: Number(body.openingBalance || 0),
    });

    return NextResponse.json({ success: true, data: party }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminPermission(req, { module: 'billing', requirePosUnlock: true });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
  try {
    await connectToDatabase();
    const body = await req.json();

    if (!body.partyId) {
      return NextResponse.json(
        { success: false, message: 'Party ID is required for editing.' },
        { status: 400 }
      );
    }

    const updatedParty = await Party.findByIdAndUpdate(
      body.partyId,
      {
        partyType: body.partyType || 'CUSTOMER',
        name: body.name,
        phone: body.phone,
        email: body.email || '',
        address: body.address || '',
        gstin: body.gstin || '',
        openingBalance: Number(body.openingBalance || 0),
      },
      { new: true }
    );

    if (!updatedParty) {
      return NextResponse.json(
        { success: false, message: 'Party not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updatedParty });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
