import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import connectToDatabase from '@/lib/db';
import Product from '@/models/Product';
import {
  findDisallowedMarketTerm,
  resolveProductCategoryWrite,
  sanitizeStorefrontCopy,
} from '@/lib/productWriteGuards';
import { resolveCategorySlug } from '@/lib/categoryResolver';
import { fetchCursorPaginatedProducts, SortOption } from '@/lib/cursorPagination';
import { captureServerEvent, captureServerException } from '@/lib/telemetry';
import { requireAdminPermission, unauthenticatedResponse } from '@/lib/authCheck';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('search');
    const category = searchParams.get('category');
    const categorySlug = searchParams.get('categorySlug');
    const subcategory = searchParams.get('subcategory');
    const slug = searchParams.get('slug');
    const cursor = searchParams.get('cursor');
    const limitParam = searchParams.get('limit');
    const sortBy = (searchParams.get('sortBy') as SortOption) || 'featured';
    const excludeSeo = searchParams.get('includeSeo') !== 'true';
    const forHome = searchParams.get('forHome') === 'true';
    const isPaginated = searchParams.has('cursor') || searchParams.has('limit') || searchParams.has('paginate') || searchParams.has('sortBy');
    const wantInactive = searchParams.get('includeInactive') === 'true';
    let includeInactive = false;
    if (wantInactive) {
      const auth = await requireAdminPermission(request, { module: 'products' });
      if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();
      includeInactive = true;
    }

    // 1. Single product slug lookup
    if (slug) {
      const queryCond: any = { slug: slug.toLowerCase().trim() };
      if (!includeInactive) {
        queryCond.isActive = { $ne: false };
      }
      const product = await Product.findOne(queryCond).lean();
      if (!product) {
        return NextResponse.json({ success: false, message: 'Product not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: product });
    }

    // 2. Cursor-based paginated search (used by /product-category/[slug] and /shop)
    if (isPaginated && limitParam !== 'all') {
      const result = await fetchCursorPaginatedProducts({
        categorySlug: categorySlug || category || undefined,
        subcategory: subcategory || undefined,
        search: query || undefined,
        sortBy,
        cursor,
        limit: limitParam ? parseInt(limitParam, 10) : 16,
        excludeSeo,
        includeInactive,
      });

      return NextResponse.json(
        {
          success: true,
          count: result.data.length,
          data: result.data,
          nextCursor: result.nextCursor,
          hasMore: result.hasMore,
          totalCount: result.totalCount,
        },
        {
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
        }
      );
    }

    // 3. Unpaginated fallback (for Homepage showcases or Admin inventory)
    const conditions: any[] = [];
    if (!includeInactive) {
      conditions.push({ isActive: { $ne: false } });
    }
    if (forHome || excludeSeo) {
      conditions.push({
        isSeoLanding: { $ne: true },
        hideFromHome: { $ne: true },
      });
    }
    if (query && query.trim()) {
      const sanitizedQuery = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      conditions.push({
        $or: [
          { name: { $regex: sanitizedQuery, $options: 'i' } },
          { slug: { $regex: sanitizedQuery, $options: 'i' } },
          { description: { $regex: sanitizedQuery, $options: 'i' } },
          { category: { $regex: sanitizedQuery, $options: 'i' } },
          { subcategory: { $regex: sanitizedQuery, $options: 'i' } },
          { tags: { $regex: sanitizedQuery, $options: 'i' } },
        ],
      });
    }
    if (categorySlug && categorySlug !== 'All') {
      const canonical = await resolveCategorySlug(categorySlug);
      const hasSub = Boolean(subcategory && subcategory !== 'All');
      if (!hasSub) {
        conditions.push({ 'categories.slug': canonical });
      } else {
        conditions.push({ categorySlug: canonical });
      }
    } else if (category && category !== 'All') {
      const sanitizedCat = category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      conditions.push({ category: { $regex: new RegExp(`^${sanitizedCat}$`, 'i') } });
    }
    if (subcategory && subcategory !== 'All') {
      const cleanSub = subcategory.trim();
      const escapedSub = cleanSub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const spaceSub = cleanSub.replace(/-/g, ' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const slugSub = cleanSub
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-');
      const singularSlug = slugSub.endsWith('s') ? slugSub.slice(0, -1) : slugSub;
      const pluralSlug = slugSub.endsWith('s') ? slugSub : `${slugSub}s`;

      conditions.push({
        $or: [
          { subcategory: new RegExp(`^${escapedSub}$`, 'i') },
          { subcategory: new RegExp(`^${spaceSub}$`, 'i') },
          { subcategorySlug: { $in: [slugSub, singularSlug, pluralSlug] } },
        ],
      });
    }

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    // Performance Optimization: Restrict payload projection for storefront homepage
    const projection = forHome
      ? {
          _id: 1,
          name: 1,
          slug: 1,
          price: 1,
          salePrice: 1,
          mrp: 1,
          image: 1,
          images: 1,
          category: 1,
          categorySlug: 1,
          categories: 1,
          subcategory: 1,
          isAvailable: 1,
          inStock: 1,
          stock: 1,
          rating: 1,
          reviewsCount: 1,
          badges: 1,
          variants: 1,
          isFeatured: 1,
          hideFromHome: 1,
          isSeoLanding: 1,
          createdAt: 1,
        }
      : {};

    const products = await Product.find(filter, projection).sort({ createdAt: -1 }).allowDiskUse(true).lean();

    const cacheHeader = includeInactive
      ? 'no-store, no-cache, must-revalidate, proxy-revalidate'
      : 'public, s-maxage=60, stale-while-revalidate=300';

    return NextResponse.json(
      { success: true, count: products.length, data: products },
      {
        headers: {
          'Cache-Control': cacheHeader,
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminPermission(request, { module: 'products' });
  if (!auth?.ok) return auth?.response ?? unauthenticatedResponse();

  try {
    await connectToDatabase();
    const body = await request.json();

    const {
      name,
      slug,
      wpId,
      description,
      descriptionHtml,
      shortDescription,
      image,
      images,
      mrp,
      price,
      quantity,
      gst,
      category,
      categorySlug,
      categories,
      tags,
      subcategory,
      variants,
      attributes,
      isActive,
    } = body;

    const cleanName = sanitizeStorefrontCopy(name);
    const cleanDescription = sanitizeStorefrontCopy(description, { preserveHtml: true });
    const cleanDescriptionHtml =
      typeof descriptionHtml === 'string'
        ? sanitizeStorefrontCopy(descriptionHtml, { preserveHtml: true })
        : undefined;
    const cleanShortDescription =
      typeof shortDescription === 'string' ? sanitizeStorefrontCopy(shortDescription) : undefined;

    // Validation
    if (
      !cleanName ||
      !cleanDescription ||
      !image ||
      mrp === undefined ||
      price === undefined ||
      quantity === undefined ||
      gst === undefined
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Please provide all required product fields (name, description, image, mrp, price, quantity, gst)',
        },
        { status: 400 }
      );
    }

    const disallowedTerm = findDisallowedMarketTerm([
      cleanName,
      cleanDescription,
      cleanDescriptionHtml,
      cleanShortDescription,
      ...(Array.isArray(variants) ? variants.map((v: any) => v?.name) : []),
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

    const numMrp = Number(mrp);
    const numPrice = Number(price);
    const numQuantity = Number(quantity);
    const numGst = Number(gst);

    const discount = numMrp > numPrice ? Math.round(((numMrp - numPrice) / numMrp) * 100) : 0;

    const formattedVariants = Array.isArray(variants)
      ? variants.map((v: any) => ({
          name: sanitizeStorefrontCopy(v.name),
          mrp: Number(v.mrp),
          price: Number(v.price),
          quantity: Number(v.quantity !== undefined ? v.quantity : 10),
          discount:
            Number(v.mrp) > Number(v.price)
              ? Math.round(((Number(v.mrp) - Number(v.price)) / Number(v.mrp)) * 100)
              : 0,
        }))
      : [];

    const generatedSlug = (slug || cleanName)
      .toString()
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const slugConflict = await Product.findOne({ slug: generatedSlug });
    if (slugConflict) {
      return NextResponse.json(
        {
          success: false,
          message: `Product slug "${generatedSlug}" is already in use by "${slugConflict.name}"`,
        },
        { status: 400 }
      );
    }

    const taxonomy = await resolveProductCategoryWrite({
      category,
      categorySlug,
      subcategory,
      secondaryCategories: Array.isArray(categories) ? categories : [],
      strictCatalogMatch: true,
    });
    if (!taxonomy.valid) {
      return NextResponse.json(
        { success: false, message: taxonomy.error || 'Invalid product category assignment' },
        { status: 400 }
      );
    }

    const newProduct = await Product.create({
      name: cleanName,
      slug: generatedSlug,
      wpId: wpId ? Number(wpId) : undefined,
      description: cleanDescription,
      ...(cleanDescriptionHtml !== undefined ? { descriptionHtml: cleanDescriptionHtml } : {}),
      ...(cleanShortDescription !== undefined ? { shortDescription: cleanShortDescription } : {}),
      image,
      images: Array.isArray(images) ? images : [image],
      mrp: numMrp,
      price: numPrice,
      discount,
      quantity: numQuantity,
      gst: numGst,
      category: taxonomy.primaryCategory,
      categorySlug: taxonomy.primarySlug,
      parentCategorySlug: taxonomy.primarySlug,
      categories: taxonomy.categories,
      tags: Array.isArray(tags) ? tags : [],
      subcategory: taxonomy.subcategory,
      subcategorySlug: taxonomy.subcategorySlug,
      variants: formattedVariants,
      attributes: Array.isArray(attributes) ? attributes : [],
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    await captureServerEvent(request, 'product_created', {
      product_id: String(newProduct._id),
      category: taxonomy.primaryCategory || 'General',
      price: numPrice,
      initial_quantity: numQuantity,
      variant_count: formattedVariants.length,
    }, 'admin-catalog');

    try {
      revalidatePath('/');
      revalidatePath('/shop');
    } catch {}

    return NextResponse.json(
      { success: true, message: 'Product created successfully', data: newProduct },
      { status: 201 }
    );
  } catch (error: any) {
    await captureServerException(request, error, 'admin-catalog');
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to create product' },
      { status: 500 }
    );
  }
}
