import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db';
import Category from '@/models/Category';
import Product from '@/models/Product';
import { invalidateCategorySlugCache } from '@/lib/categoryResolver';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { module: 'categories' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { id } = params;

    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, message: 'Category not found' },
        { status: 404 }
      );
    }

    invalidateCategorySlugCache();
    if (deleted.slug) {
      revalidatePath(`/product-category/${deleted.slug}`);
    }
    revalidatePath('/');
    revalidatePath('/shop');

    return NextResponse.json({
      success: true,
      message: 'Category deleted successfully',
      data: deleted,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to delete category' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { module: 'categories' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { id } = params;
    const body = await request.json();
    const { name, slug, image, order, showOnHome, subcategories } = body;

    const existingCat = await Category.findById(id);
    if (!existingCat) {
      return NextResponse.json(
        { success: false, message: 'Category not found' },
        { status: 404 }
      );
    }

    const updateData: any = {};
    if (name !== undefined) {
      if (!name.trim()) {
        return NextResponse.json(
          { success: false, message: 'Category name cannot be empty' },
          { status: 400 }
        );
      }
      updateData.name = name.trim();
    }

    // Category slug is permanently immutable to protect SEO, category landing URLs, and search indexation
    if (slug !== undefined && existingCat.slug && slugify(slug) !== existingCat.slug) {
      return NextResponse.json(
        {
          success: false,
          message: 'Category slugs are permanently immutable to protect SEO rankings, category URLs, and search indexation.',
        },
        { status: 400 }
      );
    }

    if (image !== undefined) updateData.image = image;
    if (order !== undefined) updateData.order = order;
    if (showOnHome !== undefined) updateData.showOnHome = Boolean(showOnHome);
    if (subcategories !== undefined) updateData.subcategories = subcategories;

    const categorySlug = existingCat.slug;
    const oldName = existingCat.name;
    const newName = updateData.name || oldName;

    // Execute transactional update across Category and referencing Product documents
    let session = null;
    try {
      session = await mongoose.startSession();
    } catch {
      // standalone MongoDB instances
    }

    if (session) {
      try {
        await session.withTransaction(async () => {
          await Category.updateOne({ _id: id }, { $set: updateData }, { session });

          if (newName !== oldName && categorySlug) {
            // arrayFilters updates every matching element safely
            await Product.updateMany(
              { 'categories.slug': categorySlug },
              { $set: { 'categories.$[c].name': newName } },
              { arrayFilters: [{ 'c.slug': categorySlug }], session }
            );

            await Product.updateMany(
              { categorySlug },
              { $set: { category: newName } },
              { session }
            );
          }
        });
      } catch (txErr: any) {
        console.warn('Transaction warning (falling back to direct updates):', txErr.message);
        await Category.updateOne({ _id: id }, { $set: updateData });
        if (newName !== oldName && categorySlug) {
          await Product.updateMany(
            { 'categories.slug': categorySlug },
            { $set: { 'categories.$[c].name': newName } },
            { arrayFilters: [{ 'c.slug': categorySlug }] }
          );
          await Product.updateMany(
            { categorySlug },
            { $set: { category: newName } }
          );
        }
      } finally {
        await session.endSession();
      }
    } else {
      await Category.updateOne({ _id: id }, { $set: updateData });
      if (newName !== oldName && categorySlug) {
        await Product.updateMany(
          { 'categories.slug': categorySlug },
          { $set: { 'categories.$[c].name': newName } },
          { arrayFilters: [{ 'c.slug': categorySlug }] }
        );
        await Product.updateMany(
          { categorySlug },
          { $set: { category: newName } }
        );
      }
    }

    // Cache invalidation & Next.js cache revalidation
    invalidateCategorySlugCache();
    if (categorySlug) {
      revalidatePath(`/product-category/${categorySlug}`);
    }
    revalidatePath('/');
    revalidatePath('/shop');
    try {
      revalidateTag('categories');
      revalidateTag('products');
    } catch {}

    const updated = await Category.findById(id).lean();

    return NextResponse.json({
      success: true,
      message: 'Category updated successfully',
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to update category' },
      { status: 500 }
    );
  }
}
