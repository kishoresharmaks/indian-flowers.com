import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';
import { UPLOAD_CAPABLE_MODULES } from '@/lib/adminModules';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAdminPermission(req, { anyOf: UPLOAD_CAPABLE_MODULES });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const folder = ((formData.get('folder') as string) || 'products').replace(/[^a-zA-Z0-9_-]/g, '');
    const variant = ((formData.get('variant') as string) || '').trim().toLowerCase();

    if (!file) {
      return NextResponse.json(
        { success: false, message: 'No file provided', error: 'No file provided' },
        { status: 400 }
      );
    }

    const validTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
    ];

    const mimeType = file.type.toLowerCase();
    const lowerName = file.name.toLowerCase();
    if (!validTypes.includes(mimeType) || lowerName.endsWith('.svg')) {
      const message = `Invalid image type: ${file.type || 'unknown'}. Allowed: JPG, PNG, WEBP, GIF.`;
      return NextResponse.json(
        { success: false, message, error: message },
        { status: 400 }
      );
    }

    // Limit individual image upload size to 15MB
    if (file.size > 15 * 1024 * 1024) {
      const message = 'File size exceeds maximum allowable limit of 15MB.';
      return NextResponse.json(
        { success: false, message, error: message },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const baseName = lowerName
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-z0-9_-]/g, '_');

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', folder);
    await mkdir(uploadDir, { recursive: true });

    let finalBuffer = buffer;
    let finalFilename: string;

    const isRasterImage = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mimeType);
    const safeExtension =
      mimeType === 'image/png'
        ? 'png'
        : mimeType === 'image/webp'
          ? 'webp'
          : mimeType === 'image/gif'
            ? 'gif'
            : 'jpg';

    // Auto-compress and convert raster images to optimized WebP
    if (isRasterImage) {
      finalFilename = `${Date.now()}-${baseName}.webp`;
      try {
        const isMobileBanner =
          folder === 'banners' &&
          (variant === 'mobile' || (variant !== 'desktop' && (baseName.includes('mobile') || baseName.includes('750'))));
        const maxWidth = isMobileBanner ? 750 : (folder === 'banners' ? 1920 : 1200);
        const maxHeight = isMobileBanner ? 950 : 1400;
        const quality = isMobileBanner ? 78 : 80;

        finalBuffer = await sharp(buffer)
          .rotate() // Auto-orient based on smartphone EXIF
          .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true })
          .webp({ quality, effort: 4 })
          .toBuffer();
      } catch (sharpErr) {
        console.warn('[Upload] Sharp compression fallback:', sharpErr);
        finalFilename = `${Date.now()}-${baseName}.${safeExtension}`;
        finalBuffer = buffer;
      }
    } else {
      // GIF assets only
      finalFilename = `${Date.now()}-${baseName}.${safeExtension}`;
    }

    await writeFile(path.join(uploadDir, finalFilename), finalBuffer);

    const publicUrl = `/uploads/${folder}/${finalFilename}`;
    return NextResponse.json({ success: true, url: publicUrl });
  } catch (error: any) {
    console.error('File upload error:', error);
    const message = error.message || 'File upload failed.';
    return NextResponse.json(
      { success: false, message, error: message },
      { status: 500 }
    );
  }
}
