import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import connectToDatabase from '@/lib/db';
import Product from '@/models/Product';
import Category from '@/models/Category';
import JsonLd from '@/components/JsonLd';
import CategoryClientPage from './CategoryClientPage';
import { getSiteUrl } from '@/lib/siteUrl';
import { fetchPagePaginatedProducts, SortOption } from '@/lib/cursorPagination';
import { buildMetadata, DEFAULT_OG_IMAGE } from '@/lib/seo';
import { getPublicStorefrontSettings, getStorefrontCategories } from '@/lib/storefrontData';
import { buildFaqPageJsonLd, getGeoFaqsForContext } from '@/lib/geoContent';

interface Props {
  params: { slug: string };
  searchParams?: { [key: string]: string | string[] | undefined };
}

export const dynamic = 'force-dynamic';

function parsePositivePage(rawPage?: string | string[]): { page: number; invalid: boolean } {
  if (rawPage === undefined) return { page: 1, invalid: false };
  const value = Array.isArray(rawPage) ? rawPage[0] : rawPage;
  const trimmed = (value || '').trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return { page: 1, invalid: true };
  }
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { page: 1, invalid: true };
  }
  return { page: parsed, invalid: false };
}

function extractCategoryQuery(searchParams?: { [key: string]: string | string[] | undefined }) {
  const rawSearch =
    typeof searchParams?.search === 'string'
      ? searchParams.search
      : typeof searchParams?.q === 'string'
      ? searchParams.q
      : undefined;
  const rawSort =
    typeof searchParams?.sortBy === 'string'
      ? searchParams.sortBy
      : typeof searchParams?.sort === 'string'
      ? searchParams.sort
      : undefined;

  const sortBy: SortOption = ['featured', 'price-asc', 'price-desc', 'name'].includes(rawSort || '')
    ? (rawSort as SortOption)
    : 'featured';

  const { page, invalid: invalidPage } = parsePositivePage(searchParams?.page);
  const hasFilterOrSort = Boolean((rawSearch && rawSearch.trim()) || sortBy !== 'featured');

  return { rawSearch, sortBy, page, invalidPage, hasFilterOrSort };
}

function slugToName(slug: string): string {
  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface ResolvedTarget {
  type: 'category' | 'subcategory';
  category: any;
  subcategory?: any;
  categoryName: string;
  categorySlug: string;
  subcategoryName?: string;
  subcategorySlug?: string;
  parentCategory?: {
    name: string;
    slug: string;
  };
}

async function resolveSlug(cleanSlug: string): Promise<ResolvedTarget | null> {
  const normalizedSlug = (cleanSlug || '').toLowerCase().trim();
  if (!normalizedSlug) return null;
  await connectToDatabase();

  // Handle spelling and plural variants
  const slugCandidates = new Set<string>([normalizedSlug]);
  if (normalizedSlug.endsWith('s')) {
    slugCandidates.add(normalizedSlug.slice(0, -1));
  } else {
    slugCandidates.add(`${normalizedSlug}s`);
  }
  if (normalizedSlug.includes('lilly')) {
    slugCandidates.add(normalizedSlug.replace(/lilly/g, 'lily'));
    slugCandidates.add(normalizedSlug.replace(/lilly/g, 'lily') + 's');
  }
  if (normalizedSlug.includes('lily')) {
    slugCandidates.add(normalizedSlug.replace(/lily/g, 'lilly'));
    slugCandidates.add(normalizedSlug.replace(/lily/g, 'lilly') + 's');
  }

  // 1. Direct parent category match (exact slug)
  for (const candidate of Array.from(slugCandidates)) {
    let cat = await Category.findOne({ slug: candidate }).lean();
    if (!cat && (candidate === 'strings-leaves' || candidate === 'strings-and-leaves')) {
      cat = await Category.findOne({
        $or: [{ slug: 'strings-and-leaves' }, { slug: 'strings-leaves' }],
      }).lean();
    }
    if (cat) {
      return {
        type: 'category',
        category: cat,
        categoryName: cat.name,
        categorySlug: cat.slug || candidate,
      };
    }
  }

  // Fallback parent category by name
  const allCategories = await Category.find({}).lean();
  for (const candidate of Array.from(slugCandidates)) {
    const cat = allCategories.find((c: any) => slugify(c.name) === candidate);
    if (cat) {
      return {
        type: 'category',
        category: cat,
        categoryName: cat.name,
        categorySlug: cat.slug || candidate,
      };
    }
  }

  // 2. Subcategory Match - PHASE A: EXACT SLUG MATCH FIRST across all categories!
  // This prevents Temple Garlands from hijacking Wedding Garlands' "lilly-garlands"!
  for (const candidate of Array.from(slugCandidates)) {
    for (const c of allCategories) {
      const sub = (c.subcategories || []).find(
        (s: any) => s.slug && s.slug.toLowerCase() === candidate
      );
      if (sub) {
        return {
          type: 'subcategory',
          category: c,
          subcategory: sub,
          categoryName: sub.name,
          categorySlug: sub.slug || cleanSlug,
          subcategoryName: sub.name,
          subcategorySlug: sub.slug || cleanSlug,
          parentCategory: {
            name: c.name,
            slug: c.slug || slugify(c.name),
          },
        };
      }
    }
  }

  // PHASE B: Subcategory Match by name slugify
  // If multiple categories share the same subcategory name (e.g. "Lilly Garlands"),
  // pick the parent category that actually has core inventory products!
  const nameMatches: Array<{ c: any; sub: any }> = [];
  for (const candidate of Array.from(slugCandidates)) {
    for (const c of allCategories) {
      const sub = (c.subcategories || []).find(
        (s: any) => slugify(s.name) === candidate
      );
      if (sub) {
        nameMatches.push({ c, sub });
      }
    }
  }

  if (nameMatches.length === 1) {
    const { c, sub } = nameMatches[0];
    return {
      type: 'subcategory',
      category: c,
      subcategory: sub,
      categoryName: sub.name,
      categorySlug: sub.slug || cleanSlug,
      subcategoryName: sub.name,
      subcategorySlug: sub.slug || cleanSlug,
      parentCategory: {
        name: c.name,
        slug: c.slug || slugify(c.name),
      },
    };
  } else if (nameMatches.length > 1) {
    // Tie-breaker: Pick the parent category that actually has core inventory products
    for (const match of nameMatches) {
      const parentSlug = match.c.slug || slugify(match.c.name);
      const count = await Product.countDocuments({
        categorySlug: parentSlug,
        subcategory: match.sub.name,
        isActive: { $ne: false },
        isSeoLanding: { $ne: true },
        hideFromHome: { $ne: true },
      });
      if (count > 0) {
        return {
          type: 'subcategory',
          category: match.c,
          subcategory: match.sub,
          categoryName: match.sub.name,
          categorySlug: match.sub.slug || cleanSlug,
          subcategoryName: match.sub.name,
          subcategorySlug: match.sub.slug || cleanSlug,
          parentCategory: {
            name: match.c.name,
            slug: parentSlug,
          },
        };
      }
    }
    const { c, sub } = nameMatches[0];
    return {
      type: 'subcategory',
      category: c,
      subcategory: sub,
      categoryName: sub.name,
      categorySlug: sub.slug || cleanSlug,
      subcategoryName: sub.name,
      subcategorySlug: sub.slug || cleanSlug,
      parentCategory: {
        name: c.name,
        slug: c.slug || slugify(c.name),
      },
    };
  }

  return null;
}

const getCachedResolvedCategory = cache(async (cleanSlug: string): Promise<ResolvedTarget | null> => {
  await connectToDatabase();
  return resolveSlug(cleanSlug);
});

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const cleanSlug = (params.slug || '').toLowerCase().trim();
  const { page, invalidPage, hasFilterOrSort } = extractCategoryQuery(searchParams);

  try {
    const resolved = await getCachedResolvedCategory(cleanSlug);

    if (resolved) {
      const resolvedCanonicalSlug =
        resolved.type === 'subcategory'
          ? resolved.subcategorySlug || resolved.categorySlug || cleanSlug
          : resolved.categorySlug || cleanSlug;
      const baseCanonicalUrl = `${siteUrl}/product-category/${resolvedCanonicalSlug}`;
      const canonicalUrl =
        !invalidPage && !hasFilterOrSort && page > 1 ? `${baseCanonicalUrl}?page=${page}` : baseCanonicalUrl;

      const rawImg = resolved.subcategory?.image || resolved.category?.image;
      const absoluteImage = rawImg
        ? {
            url: rawImg.startsWith('http')
              ? rawImg
              : `${siteUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`,
            alt: `${resolved.subcategoryName || resolved.categoryName} — Indian-Flowers.com`,
          }
        : {
            ...DEFAULT_OG_IMAGE,
            url: `${siteUrl}${DEFAULT_OG_IMAGE.url}`,
            alt: `${resolved.subcategoryName || resolved.categoryName} — Indian-Flowers.com`,
          };

      if (resolved.type === 'subcategory') {
        const titleSegment =
          !invalidPage && !hasFilterOrSort && page > 1
            ? `${resolved.subcategoryName} — Page ${page}`
            : `${resolved.subcategoryName}`;
        const description = `Shop authentic handcrafted ${resolved.subcategoryName} from our ${resolved.parentCategory?.name} collection. Cold-chain USA delivery for weddings and pujas.`;

        return buildMetadata({
          title: titleSegment,
          description,
          canonical: canonicalUrl,
          image: absoluteImage,
          noindex: invalidPage || hasFilterOrSort,
          follow: !invalidPage,
        });
      }

      const titleSegment =
        !invalidPage && !hasFilterOrSort && page > 1
          ? `${resolved.categoryName} — Page ${page}`
          : `${resolved.categoryName}`;
      const description = `Shop authentic ${resolved.categoryName} online with cold-chain nationwide USA delivery. Fresh jasmine strings, handcrafted garlands, and pooja essentials.`;

      return buildMetadata({
        title: titleSegment,
        description,
        canonical: canonicalUrl,
        image: absoluteImage,
        noindex: invalidPage || hasFilterOrSort,
        follow: !invalidPage,
      });
    }
  } catch (err) {
    // Fallback below
  }

  const fallbackName = slugToName(cleanSlug);
  const baseCanonicalUrl = `${siteUrl}/product-category/${cleanSlug}`;
  const canonicalUrl =
    !invalidPage && !hasFilterOrSort && page > 1 ? `${baseCanonicalUrl}?page=${page}` : baseCanonicalUrl;

  return buildMetadata({
    title:
      !invalidPage && !hasFilterOrSort && page > 1
        ? `${fallbackName} — Page ${page}`
        : fallbackName,
    description: 'Shop fresh Indian flowers and garlands delivered across the United States.',
    canonical: canonicalUrl,
    noindex: invalidPage || hasFilterOrSort,
    follow: !invalidPage,
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const siteUrl = getSiteUrl();
  const cleanSlug = (params.slug || '').toLowerCase().trim();
  const { rawSearch, sortBy, page, invalidPage, hasFilterOrSort } = extractCategoryQuery(searchParams);

  if (invalidPage) {
    notFound();
  }

  let resolved: ResolvedTarget | null = null;
  let categoryDisplayName = slugToName(cleanSlug);
  const categoryDescription = '';
  let initialProducts: any[] = [];
  let currentPage = page;
  let totalPages = 1;
  let totalCount = 0;
  let parentTotalCount = 0;
  let mainCategories: any[] = [];
  let storeSettings: any = null;
  let subcategoriesWithCounts: {
    name: string;
    slug: string;
    image?: string;
    count: number;
  }[] = [];

  try {
    const [resolvedTarget, categoriesData, loadedSettings] = await Promise.all([
      getCachedResolvedCategory(cleanSlug),
      getStorefrontCategories(),
      getPublicStorefrontSettings(),
    ]);

    resolved = resolvedTarget;
    mainCategories = categoriesData.mainCategories;
    storeSettings = loadedSettings;

    if (resolved) {
      if (resolved.type === 'subcategory') {
        categoryDisplayName = resolved.subcategoryName || resolved.categoryName;
        const parentSlug = resolved.parentCategory!.slug;

        const paginated = await fetchPagePaginatedProducts({
          categorySlug: parentSlug,
          subcategory: resolved.subcategoryName,
          search: rawSearch,
          sortBy,
          page,
          limit: 16,
          excludeSeo: true,
        });

        if (page > paginated.totalPages) {
          notFound();
        }

        initialProducts = paginated.data;
        currentPage = paginated.page;
        totalPages = paginated.totalPages;
        totalCount = paginated.totalCount;

        const parentCategoryEntry = mainCategories.find(
          (c: any) => c.slug?.toLowerCase() === parentSlug.toLowerCase()
        );
        parentTotalCount = parentCategoryEntry?.count ?? totalCount;
        subcategoriesWithCounts = (parentCategoryEntry?.subcategories || []).map((sub: any) => ({
          name: sub.name,
          slug: sub.slug,
          image: sub.image || '',
          count: sub.count || 0,
        }));
      } else {
        categoryDisplayName = resolved.categoryName;
        const catSlug = resolved.categorySlug;

        const paginated = await fetchPagePaginatedProducts({
          categorySlug: catSlug,
          search: rawSearch,
          sortBy,
          page,
          limit: 16,
          excludeSeo: true,
        });

        if (page > paginated.totalPages) {
          notFound();
        }

        initialProducts = paginated.data;
        currentPage = paginated.page;
        totalPages = paginated.totalPages;
        totalCount = paginated.totalCount;
        parentTotalCount = totalCount;

        const categoryEntry = mainCategories.find(
          (c: any) => c.slug?.toLowerCase() === catSlug.toLowerCase()
        );
        subcategoriesWithCounts = (categoryEntry?.subcategories || []).map((sub: any) => ({
          name: sub.name,
          slug: sub.slug,
          image: sub.image || '',
          count: sub.count || 0,
        }));
      }
    } else {
      const paginated = await fetchPagePaginatedProducts({
        categorySlug: cleanSlug,
        search: rawSearch,
        sortBy,
        page,
        limit: 16,
        excludeSeo: true,
      });

      if (paginated.totalCount === 0 || page > paginated.totalPages) {
        notFound();
      }

      initialProducts = paginated.data;
      currentPage = paginated.page;
      totalPages = paginated.totalPages;
      totalCount = paginated.totalCount;
      parentTotalCount = totalCount;
    }
  } catch (err) {
    if ((err as any)?.digest?.includes('NEXT_NOT_FOUND')) {
      throw err;
    }
    console.error(`Error loading category ${cleanSlug}:`, err);
  }

  const resolvedCanonicalSlug = resolved
    ? resolved.type === 'subcategory'
      ? resolved.subcategorySlug || resolved.categorySlug || cleanSlug
      : resolved.categorySlug || cleanSlug
    : cleanSlug;

  const baseCanonicalUrl = `${siteUrl}/product-category/${resolvedCanonicalSlug}`;
  const canonicalUrl =
    !hasFilterOrSort && currentPage > 1 ? `${baseCanonicalUrl}?page=${currentPage}` : baseCanonicalUrl;

  // Structured Data (JSON-LD)
  const breadcrumbItems: any[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: siteUrl,
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'Collections',
      item: `${siteUrl}/shop`,
    },
  ];

  if (resolved?.type === 'subcategory' && resolved.parentCategory) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: resolved.parentCategory.name,
      item: `${siteUrl}/product-category/${resolved.parentCategory.slug}`,
    });
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 4,
      name: categoryDisplayName,
      item: canonicalUrl,
    });
  } else {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: categoryDisplayName,
      item: canonicalUrl,
    });
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: categoryDisplayName,
    url: canonicalUrl,
    description: `Shop authentic ${categoryDisplayName} online with fast nationwide delivery across the United States.`,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: initialProducts.map((prod: any, idx: number) => ({
        '@type': 'ListItem',
        position: (currentPage - 1) * 16 + idx + 1,
        url: `${siteUrl}/product/${prod.slug || prod._id}`,
        name: prod.name,
      })),
    },
  };

  const categoryFaqs = getGeoFaqsForContext({
    categorySlug: resolvedCanonicalSlug,
    categoryName: categoryDisplayName,
  });
  const faqJsonLd = buildFaqPageJsonLd(categoryFaqs, canonicalUrl);

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={collectionJsonLd} />
      <JsonLd data={faqJsonLd} />
      <CategoryClientPage
        categorySlug={resolved?.categorySlug || cleanSlug}
        categoryName={categoryDisplayName}
        categoryDescription={categoryDescription}
        initialProducts={initialProducts}
        initialPage={currentPage}
        initialTotalPages={totalPages}
        initialTotalCount={totalCount}
        initialSort={sortBy}
        isSubcategory={resolved?.type === 'subcategory'}
        subcategoryName={resolved?.subcategoryName}
        currentSlug={resolvedCanonicalSlug}
        parentCategory={
          resolved?.parentCategory
            ? {
                name: resolved.parentCategory.name,
                slug: resolved.parentCategory.slug,
                totalCount: parentTotalCount,
              }
            : resolved?.type === 'category'
            ? {
                name: resolved.categoryName,
                slug: resolved.categorySlug,
                totalCount: totalCount,
              }
            : undefined
        }
        subcategories={subcategoriesWithCounts}
        categories={mainCategories}
        storeSettings={storeSettings}
      />
    </>
  );
}
