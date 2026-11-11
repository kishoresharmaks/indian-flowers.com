import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import connectToDatabase from '@/lib/db';
import Banner from '@/models/Banner';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectToDatabase();
    

    const banners = await Banner.find({ active: { $ne: false } })
      .sort({ order: 1, createdAt: -1 })
      .allowDiskUse(true)
      .lean();
    return NextResponse.json(
      { success: true, count: banners.length, data: banners },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch banners' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, { module: 'banners' });
    if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
    await connectToDatabase();
    const body = await request.json();
    const { title, eyebrow, description, ctaText, image, mobileImage, link, badgeText, order } = body;

    if (!title || !image) {
      return NextResponse.json(
        { success: false, message: 'Banner title and image are required' },
        { status: 400 }
      );
    }

    const banner = await Banner.create({
      title,
      eyebrow: eyebrow || '',
      description: description || '',
      ctaText: ctaText || 'Shop Now',
      image,
      mobileImage: mobileImage || '',
      link: link || '',
      badgeText: badgeText || '',
      order: order || 0,
      active: true,
    });
    try {
      revalidatePath('/');
    } catch (e) {
      console.warn('[revalidatePath] Homepage cache purge warning:', e);
    }

    return NextResponse.json({ success: true, data: banner }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to create banner' },
      { status: 500 }
    );
  }
}
