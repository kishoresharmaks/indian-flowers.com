import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ShopClientPage from './ShopClientPage';
import JsonLd from '@/components/JsonLd';
import { getSiteUrl } from '@/lib/siteUrl';
import { fetchPagePaginatedProducts, SortOption } from '@/lib/cursorPagination';
import { buildMetadata } from '@/lib/seo';
import { getPublicStorefrontSettings, getStorefrontCategories } from '@/lib/storefrontData';
import { buildFaqPageJsonLd, DEFAULT_STORE_FAQS } from '@/lib/geoContent';

export const dynamic = 'force-dynamic';

interface ShopPageProps {
  searchParams?: { [key: string]: string | string[] | undefined };
}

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

function extractShopQuery(searchParams?: { [key: string]: string | string[] | undefined }) {
  const rawCat =
    typeof searchParams?.category === 'string'
      ? searchParams.category
      : typeof searchParams?.categorySlug === 'string'
      ? searchParams.categorySlug
      : undefined;
  const rawSub =
    typeof searchParams?.subcategory === 'string'
      ? searchParams.subcategory
      : typeof searchParams?.subcat === 'string'
      ? searchParams.subcat
      : undefined;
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

  const hasFilterOrSort = Boolean(
    (rawSearch && rawSearch.trim()) ||
      (rawCat && rawCat.trim().toLowerCase() !== 'all') ||
      (rawSub && rawSub.trim().toLowerCase() !== 'all') ||
      sortBy !== 'featured'
  );

  return { rawCat, rawSub, rawSearch, sortBy, page, invalidPage, hasFilterOrSort };
}

export async function generateMetadata({ searchParams }: ShopPageProps): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const { page, invalidPage, hasFilterOrSort } = extractShopQuery(searchParams);

  const canonicalUrl =
    !invalidPage && !hasFilterOrSort && page > 1 ? `${siteUrl}/shop?page=${page}` : `${siteUrl}/shop`;

  const titleSegment =
    !invalidPage && !hasFilterOrSort && page > 1
      ? `Shop Fresh Flowers — Page ${page}`
      : 'Shop Fresh Indian Flowers';

  return buildMetadata({
    title: titleSegment,
    description:
      'Browse fresh Indian flowers, handcrafted wedding garlands, jasmine strings (Mallipoo), temple flowers, and pooja essentials delivered across the USA.',
    canonical: canonicalUrl,
    noindex: invalidPage || hasFilterOrSort,
    follow: !invalidPage,
  });
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const siteUrl = getSiteUrl();
  const { rawCat, rawSub, rawSearch, sortBy, page, invalidPage, hasFilterOrSort } =
    extractShopQuery(searchParams);

  if (invalidPage) {
    notFound();
  }

  let initialProducts: any[] = [];
  let currentPage = page;
  let totalPages = 1;
  let totalCount = 0;
  let initialAllCount = 0;
  let mainCategories: any[] = [];
  let storeSettings: any = null;
  let initialCategory = 'all';
  let initialSubcategory = 'all';

  try {
    const [paginated, categoriesData, loadedSettings] = await Promise.all([
      fetchPagePaginatedProducts({
        categorySlug: rawCat,
        subcategory: rawSub,
        search: rawSearch,
        sortBy,
        page,
        limit: 16,
        excludeSeo: true,
      }),
      getStorefrontCategories(),
      getPublicStorefrontSettings(),
    ]);

    if (page > paginated.totalPages) {
      notFound();
    }

    initialProducts = paginated.data;
    currentPage = paginated.page;
    totalPages = paginated.totalPages;
    totalCount = paginated.totalCount;
    initialAllCount = categoriesData.allCount;
    mainCategories = categoriesData.mainCategories;
    storeSettings = loadedSettings;

    // Resolve initial category and subcategory from raw parameters
    if (rawCat && rawCat.toLowerCase() !== 'all') {
      const cleanCat = rawCat.trim().toLowerCase();
      const matchedCat = mainCategories.find(
        (c: any) =>
          c.slug.toLowerCase() === cleanCat ||
          c.name.trim().toLowerCase() === cleanCat ||
          c.slug.toLowerCase() === cleanCat.replace(/[^a-z0-9]+/g, '-')
      );
      initialCategory = matchedCat ? matchedCat.slug : cleanCat.replace(/[^a-z0-9]+/g, '-');
    }

    if (rawSub && rawSub.toLowerCase() !== 'all') {
      const cleanSub = rawSub.trim().toLowerCase();
      const slugSub = cleanSub.replace(/[^a-z0-9]+/g, '-');
      let matchedSub: any;
      let parentCat: any;

      if (initialCategory !== 'all') {
        parentCat = mainCategories.find((c: any) => c.slug === initialCategory);
        if (parentCat?.subcategories) {
          matchedSub = parentCat.subcategories.find(
            (s: any) =>
              s.name.trim().toLowerCase() === cleanSub ||
              s.slug?.toLowerCase() === cleanSub ||
              s.slug?.toLowerCase() === slugSub ||
              s.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') === slugSub
          );
        }
      }

      if (!matchedSub) {
        for (const cat of mainCategories) {
          if (cat.subcategories) {
            const m = cat.subcategories.find(
              (s: any) =>
                s.name.trim().toLowerCase() === cleanSub ||
                s.slug?.toLowerCase() === cleanSub ||
                s.slug?.toLowerCase() === slugSub ||
                s.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') === slugSub
            );
            if (m) {
              matchedSub = m;
              parentCat = cat;
              break;
            }
          }
        }
      }

      if (matchedSub) {
        initialSubcategory = matchedSub.name;
        if (initialCategory === 'all' && parentCat) {
          initialCategory = parentCat.slug;
        }
      } else {
        initialSubcategory = rawSub.trim();
      }
    }
  } catch (err) {
    if ((err as any)?.digest?.includes('NEXT_NOT_FOUND')) {
      throw err;
    }
    console.error('Error fetching shop data:', err);
  }

  const canonicalShopUrl =
    !hasFilterOrSort && currentPage > 1 ? `${siteUrl}/shop?page=${currentPage}` : `${siteUrl}/shop`;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Shop',
        item: canonicalShopUrl,
      },
    ],
  };

  const faqJsonLd = buildFaqPageJsonLd(DEFAULT_STORE_FAQS, canonicalShopUrl);

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={faqJsonLd} />
      <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6] animate-pulse" />}>
        <ShopClientPage
          initialProducts={initialProducts}
          initialPage={currentPage}
          initialTotalPages={totalPages}
          initialTotalCount={totalCount}
          initialAllCount={initialAllCount}
          mainCategories={mainCategories}
          initialCategory={initialCategory}
          initialSubcategory={initialSubcategory}
          initialSearch={rawSearch || ''}
          initialSort={sortBy}
          storeSettings={storeSettings}
        />
      </Suspense>
    </>
  );
}
