import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db';
import Product from '@/models/Product';
import Category from '@/models/Category';
import { validateCategoryCap, sanitizeCategorySlug } from '@/lib/categoryHelpers';
import {
  findDisallowedMarketTerm,
  resolveProductCategoryWrite,
  sanitizeStorefrontCopy,
} from '@/lib/productWriteGuards';
import { captureServerEvent } from '@/lib/telemetry';
import {
  getOptionalAdminActor,
  requireAdminPermission,
  unauthenticatedResponse,
} from '@/lib/authCheck';
import { hasModulePermission } from '@/lib/adminModules';

export const dynamic = 'force-dynamic';

/**
 * Automatically cascades isActive status changes or deletion disables from a Core Product
 * to all of its associated programmatic State/City SEO Landing Products.
 */
async function cascadeProductStatus(
  coreProduct: any,
  isActive: boolean
): Promise<{ matchedCount: number; modifiedCount: number }> {
  if (!coreProduct || coreProduct.isSeoLanding || coreProduct.hideFromHome) {
    return { matchedCount: 0, modifiedCount: 0 };
  }

  const cleanImg = (coreProduct.image || '').trim();
  const cleanSlug = (coreProduct.slug || '').trim().toLowerCase();
  const cleanName = (coreProduct.name || '').trim();

  // Extract alphanumeric product code prefix (e.g., RP04, CG27, VENI09, BR06)
  const codeMatch =
    cleanName.match(/\b([A-Za-z]{2,6}\s*[-]?\s*\d{1,4}[A-Za-z]?)\b/) ||
    cleanSlug.match(/\b([A-Za-z]{2,6}\s*[-]?\s*\d{1,4}[A-Za-z]?)\b/);
  const code = codeMatch ? codeMatch[1].replace(/[-\s]/g, '').toLowerCase() : '';

  const orConditions: any[] = [];

  // 1. Shared Image Path
  if (cleanImg) {
    orConditions.push({
      image: new RegExp(`^${cleanImg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
  }

  // 2. Product Code in title or slug
  if (code && code.length >= 3) {
    orConditions.push({ name: new RegExp(`\\b${code}\\b`, 'i') });
    orConditions.push({ slug: new RegExp(`\\b${code}\\b`, 'i') });
  }

  // 3. Slug prefix match (e.g., "button-rose-garland-dallas-tx" starts with "button-rose-garland-")
  if (cleanSlug && cleanSlug.length >= 4) {
    orConditions.push({
      slug: new RegExp(`^${cleanSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-`, 'i'),
    });
  }

  if (orConditions.length === 0) {
    return { matchedCount: 0, modifiedCount: 0 };
  }

  const filter = {
    _id: { $ne: coreProduct._id },
    $or: [{ isSeoLanding: true }, { hideFromHome: true }],
    $and: [{ $or: orConditions }],
  };

  const result = await Product.updateMany(filter, {
    $set: { isActive: Boolean(isActive) },
  });

  return {
    matchedCount: result.matchedCount || 0,
    modifiedCount: result.modifiedCount || 0,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const { id } = params;

    let product = null;
    product = await Product.findOne({ slug: id.toLowerCase().trim() }).lean();

    if (!product && mongoose.isValidObjectId(id)) {
      product = await Product.findById(id).lean();
    }

    if (!product) {
      // Fallback lookup by exact or hyphenated name
      product = await Product.findOne({
        $or: [
          { name: new RegExp(`^${id.replace(/-/g, ' ')}$`, 'i') },
          { name: new RegExp(`^${id}$`, 'i') },
        ],
      }).lean();
    }

    if (!product) {
      return NextResponse.json(
        { success: false, message: 'Product not found' },
        { status: 404 }
      );
    }

    if (product.isActive === false) {
      const actor = await getOptionalAdminActor(request);
      if (!actor) {
        return NextResponse.json(
          { success: false, message: 'Product not found' },
          { status: 404 }
        );
      }
      if (!hasModulePermission(actor, 'products')) {
        const perm = await requireAdminPermission(request, { module: 'products' });
        if (!perm?.ok) return perm?.response ?? unauthenticatedResponse();
      }
    }
    return NextResponse.json({ success: true, data: product });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch product' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { module: 'products' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { id } = params;

    const targetProduct = await Product.findOne(
      mongoose.isValidObjectId(id) ? { _id: id } : { slug: id }
    );
    if (!targetProduct) {
      return NextResponse.json(
        { success: false, message: 'Product not found' },
        { status: 404 }
      );
    }

    // Per user specification: On deleting a core product, automatically disable
    // all its associated state SEO landing pages to prevent out-of-stock orders
    let disabledSeoCount = 0;
    try {
      const cascade = await cascadeProductStatus(targetProduct, false);
      disabledSeoCount = cascade.modifiedCount;
    } catch (cascadeErr) {
      console.error('[Product Delete Cascade] Failed to disable associated state pages:', cascadeErr);
    }

    const deletedProduct = await Product.findByIdAndDelete(targetProduct._id);

    try {
      revalidatePath('/');
      revalidatePath('/shop');
    } catch {}

    return NextResponse.json({
      success: true,
      message:
        disabledSeoCount > 0
          ? `Product deleted successfully. ${disabledSeoCount} associated state landing page(s) were automatically set to disabled.`
          : 'Product deleted successfully',
      data: deletedProduct,
      disabledSeoCount,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to delete product' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAdminPermission(request, { module: 'products' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const { id } = params;
    const body = await request.json();

    if (typeof body.name === 'string') {
      body.name = sanitizeStorefrontCopy(body.name);
      if (!body.name) {
        return NextResponse.json(
          { success: false, message: 'Product name cannot be empty' },
          { status: 400 }
        );
      }
    }
    if (typeof body.description === 'string') {
      body.description = sanitizeStorefrontCopy(body.description, { preserveHtml: true });
    }
    if (typeof body.descriptionHtml === 'string') {
      body.descriptionHtml = sanitizeStorefrontCopy(body.descriptionHtml, { preserveHtml: true });
    }
    if (typeof body.shortDescription === 'string') {
      body.shortDescription = sanitizeStorefrontCopy(body.shortDescription);
    }
    if (Array.isArray(body.variants)) {
      body.variants = body.variants.map((v: any) => ({
        ...v,
        ...(typeof v?.name === 'string' ? { name: sanitizeStorefrontCopy(v.name) } : {}),
      }));
    }

    const disallowedTerm = findDisallowedMarketTerm([
      body.name,
      body.description,
      body.descriptionHtml,
      body.shortDescription,
      ...(Array.isArray(body.variants) ? body.variants.map((v: any) => v?.name) : []),
    ]);
    if (disallowedTerm) {
      return NextResponse.json(
        {
          success: false,
          message: `Customer-facing product copy must use USD ($) for US delivery and cannot contain "${disallowedTerm}".`,
        },
        { status: 400 }
      );
    }

    if (body.mrp && body.price) {
      body.discount = Math.round(((body.mrp - body.price) / body.mrp) * 100);
    }

    if (body.slug !== undefined) {
      const sanitizedSlug = body.slug
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');

      if (!sanitizedSlug) {
        return NextResponse.json(
          { success: false, message: 'Product slug cannot be empty' },
          { status: 400 }
        );
      }

      const conflict = await Product.findOne({
        slug: sanitizedSlug,
        _id: { $ne: id },
      });
      if (conflict) {
        return NextResponse.json(
          {
            success: false,
            message: `Product slug "${sanitizedSlug}" is already in use by "${conflict.name}"`,
          },
          { status: 400 }
        );
      }
      body.slug = sanitizedSlug;
    }

    if (body.image) {
      if (!Array.isArray(body.images) || body.images.length === 0) {
        body.images = [body.image];
      } else if (body.images[0] !== body.image) {
        body.images = [body.image, ...body.images.filter((img: string) => img !== body.image)];
      }
    }

    if (body.category && typeof body.category === 'string') {
      const generatedSlug = body.category
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (!body.categorySlug) {
        body.categorySlug = generatedSlug;
      }
      if (!body.parentCategorySlug) {
        body.parentCategorySlug = body.categorySlug;
      }
    }

    if (body.subcategory !== undefined) {
      body.subcategorySlug = body.subcategory
        ? body.subcategory
            .toString()
            .toLowerCase()
            .trim()
            .replace(/[^\w\s-]/g, '')
            .replace(/[\s_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
        : '';
    }

    // Cap validation: if the write explicitly updates categories, enforce maximum 4 categories
    if (body.categories !== undefined && Array.isArray(body.categories)) {
      const capCheck = validateCategoryCap(body.categories.length);
      if (!capCheck.valid) {
        return NextResponse.json(
          { success: false, message: capCheck.error },
          { status: 400 }
        );
      }
    }

    // Auto-synchronize categories array to eliminate stale cross-category taxonomy pollution
    const current = await Product.findOne(
      mongoose.isValidObjectId(id) ? { _id: id } : { slug: id }
    ).lean();

    let subcategoryReset = false;
    if (current) {
      const effectiveCat = (body.category !== undefined ? body.category : (current as any).category || '').trim();
      const effectiveCatSlug = (body.categorySlug !== undefined ? body.categorySlug : (current as any).categorySlug || '').trim();
      let effectiveSubSlug = (body.subcategorySlug !== undefined ? body.subcategorySlug : (current as any).subcategorySlug || '').trim();
      const rawCategories = body.categories !== undefined ? body.categories : (current as any).categories;

      // If primary category changed, verify that the new category owns the subcategory
      if (body.category !== undefined && body.category !== (current as any).category) {
        const catDoc = await Category.findOne({
          $or: [
            { name: new RegExp(`^${effectiveCat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
            { slug: effectiveCatSlug || sanitizeCategorySlug(effectiveCat) },
          ],
        }).lean();

        const activeSubSlug = effectiveSubSlug.toLowerCase();
        const validSub = catDoc?.subcategories?.some(
          (s: any) => (s.slug || '').toLowerCase() === activeSubSlug || s.name.toLowerCase() === (body.subcategory || '').toLowerCase()
        );

        if (!validSub && activeSubSlug) {
          body.subcategory = '';
          body.subcategorySlug = '';
          effectiveSubSlug = '';
          subcategoryReset = true;
        }
      }

      if (effectiveCat) {
        const taxonomyChanged =
          (body.category !== undefined && body.category !== (current as any).category) ||
          (body.categorySlug !== undefined && body.categorySlug !== (current as any).categorySlug);
        const strictCatalogMatch = Boolean(
          taxonomyChanged || body.categories !== undefined || body.subcategory !== undefined
        );

        const resolvedTaxonomy = await resolveProductCategoryWrite({
          category: effectiveCat,
          categorySlug: effectiveCatSlug,
          subcategory: body.subcategory !== undefined ? body.subcategory : (current as any).subcategory,
          secondaryCategories: Array.isArray(rawCategories) ? rawCategories : [],
          strictCatalogMatch,
        });

        if (!resolvedTaxonomy.valid) {
          return NextResponse.json(
            { success: false, message: resolvedTaxonomy.error || 'Invalid product category assignment' },
            { status: 400 }
          );
        }

        body.category = resolvedTaxonomy.primaryCategory;
        body.categorySlug = resolvedTaxonomy.primarySlug;
        body.parentCategorySlug = resolvedTaxonomy.primarySlug;
        body.categories = resolvedTaxonomy.categories;
        if (body.subcategory !== undefined && resolvedTaxonomy.subcategorySlug) {
          body.subcategory = resolvedTaxonomy.subcategory;
          body.subcategorySlug = resolvedTaxonomy.subcategorySlug;
        }
      }
    }

    let updatedProduct = null;
    if (mongoose.isValidObjectId(id)) {
      updatedProduct = await Product.findByIdAndUpdate(id, body, {
        new: true,
        runValidators: true,
      });
    } else {
      updatedProduct = await Product.findOneAndUpdate({ slug: id }, body, {
        new: true,
        runValidators: true,
      });
    }

    if (!updatedProduct) {
      return NextResponse.json(
        { success: false, message: 'Product not found' },
        { status: 404 }
      );
    }

    if (subcategoryReset) {
      await captureServerEvent(request as any, 'product_subcategory_reset_on_category_switch', {
        product_id: String(updatedProduct._id),
        old_category: (current as any)?.category,
        new_category: body.category,
      }, 'admin-catalog');
    }

    // Cascade isActive status to associated state/SEO landing products
    let cascadedCount = 0;
    if (body.isActive !== undefined && !updatedProduct.isSeoLanding && !updatedProduct.hideFromHome) {
      try {
        const cascadeResult = await cascadeProductStatus(updatedProduct, Boolean(body.isActive));
        cascadedCount = cascadeResult.modifiedCount;
      } catch (cascadeErr) {
        console.error('[Product Cascade] Error cascading status to state products:', cascadeErr);
      }
    }

    try {
      revalidatePath('/');
      revalidatePath('/shop');
      if (updatedProduct.slug) {
        revalidatePath(`/product/${updatedProduct.slug}`);
      }
    } catch {}

    return NextResponse.json({
      success: true,
      message:
        cascadedCount > 0
          ? `Product updated successfully. ${cascadedCount} associated state landing page(s) were automatically ${body.isActive ? 'enabled' : 'disabled'}.`
          : 'Product updated successfully',
      data: updatedProduct,
      cascadedCount,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to update product' },
      { status: 500 }
    );
  }
}
