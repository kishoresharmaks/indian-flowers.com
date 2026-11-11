import { MetadataRoute } from 'next';
import connectToDatabase from '@/lib/db';
import Product from '@/models/Product';
import Category from '@/models/Category';
import Policy from '@/models/Policy';
import Blog from '@/models/Blog';
import { DEFAULT_POLICIES } from '@/lib/defaultPolicies';
import { DEFAULT_BLOGS } from '@/lib/defaultBlogs';
import { CANONICAL_STOREFRONT_CATEGORIES } from '@/lib/storefrontDefaults';
import { getSiteUrl } from '@/lib/siteUrl';

export const dynamic = 'force-dynamic';
export const revalidate = 3600; // Revalidate every hour

function safeDate(val: unknown, fallback: Date): Date {
  if (!val) return fallback;
  const parsed = new Date(val as string | number | Date);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();

  // Static dates for pages with no real DB-driven lastModified source.
  // Using stable dates avoids a constantly-changing sitemap on every request.
  // Update these manually when the page content is substantially revised.
  const SITE_LAUNCH_DATE = new Date('2024-01-01');
  const LAST_LAYOUT_UPDATE = new Date('2025-01-01');

  // 1. Static Core Storefront Routes
  const routes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: LAST_LAYOUT_UPDATE,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/shop`,
      lastModified: LAST_LAYOUT_UPDATE,
      changeFrequency: 'daily',
      priority: 0.95,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: SITE_LAUNCH_DATE,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: SITE_LAUNCH_DATE,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    // 1.5. Dynamic Editorial & Guides Index (/blog)
    {
      url: `${baseUrl}/blog`,
      lastModified: LAST_LAYOUT_UPDATE,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
  ];

  await connectToDatabase().catch((err) =>
    console.error('Sitemap DB connection failed:', err)
  );

  // 2. Legal, Shipping & Customer Trust Policy Routes
  try {
    const dbPolicies = await Policy.find({ isPublished: true }, 'slug updatedAt').lean();
    const policySlugs =
      dbPolicies && dbPolicies.length > 0
        ? dbPolicies
        : DEFAULT_POLICIES.filter((p) => p.isPublished).map((p) => ({
            slug: p.slug,
            updatedAt: LAST_LAYOUT_UPDATE,
          }));

    policySlugs.forEach((pol: any) => {
      routes.push({
        url: `${baseUrl}/policy/${pol.slug}`,
        lastModified: safeDate(pol.updatedAt, LAST_LAYOUT_UPDATE),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    });
  } catch (error) {
    DEFAULT_POLICIES.filter((p) => p.isPublished).forEach((p) => {
      routes.push({
        url: `${baseUrl}/policy/${p.slug}`,
        lastModified: LAST_LAYOUT_UPDATE,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    });
  }

  // 3. Populated Category & Subcategory Landing Pages (/product-category/[slug])
  try {
    const categoryMap = new Map<string, Date>();

    const [dbCategories, distinctCatSlugs, distinctCatArraySlugs, distinctSubSlugs] =
      await Promise.all([
        Category.find({}, 'slug updatedAt subcategories').lean(),
        Product.distinct('categorySlug', {
          isActive: { $ne: false },
          isSeoLanding: { $ne: true },
          hideFromHome: { $ne: true },
        }),
        Product.distinct('categories.slug', {
          isActive: { $ne: false },
          isSeoLanding: { $ne: true },
          hideFromHome: { $ne: true },
        }),
        Product.distinct('subcategorySlug', {
          isActive: { $ne: false },
          isSeoLanding: { $ne: true },
          hideFromHome: { $ne: true },
        }),
      ]);

    const populatedCategorySlugs = new Set<string>(
      [...distinctCatSlugs, ...distinctCatArraySlugs]
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.toLowerCase().trim())
    );
    const populatedSubcategorySlugs = new Set<string>(
      distinctSubSlugs
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.toLowerCase().trim())
    );

    const sourceCategories =
      dbCategories && dbCategories.length > 0
        ? dbCategories
        : CANONICAL_STOREFRONT_CATEGORIES;

    const enforcePopulatedFilter =
      populatedCategorySlugs.size > 0 || populatedSubcategorySlugs.size > 0;

    sourceCategories.forEach((c: any) => {
      const catSlug = typeof c.slug === 'string' ? c.slug.toLowerCase().trim() : '';
      if (!catSlug) return;

      const catUpdatedAt = safeDate(c.updatedAt, LAST_LAYOUT_UPDATE);
      const hasPopulatedSub =
        Array.isArray(c.subcategories) &&
        c.subcategories.some((sub: any) => {
          const s = typeof sub?.slug === 'string' ? sub.slug.toLowerCase().trim() : '';
          return Boolean(s && populatedSubcategorySlugs.has(s));
        });

      if (!enforcePopulatedFilter || populatedCategorySlugs.has(catSlug) || hasPopulatedSub) {
        categoryMap.set(catSlug, catUpdatedAt);
      }

      if (Array.isArray(c.subcategories)) {
        c.subcategories.forEach((sub: any) => {
          const subSlug = typeof sub?.slug === 'string' ? sub.slug.toLowerCase().trim() : '';
          if (!subSlug) return;
          if (enforcePopulatedFilter && !populatedSubcategorySlugs.has(subSlug)) return;
          if (!categoryMap.has(subSlug)) {
            categoryMap.set(subSlug, safeDate(sub.updatedAt, catUpdatedAt));
          }
        });
      }
    });

    categoryMap.forEach((lastMod, catSlug) => {
      routes.push({
        url: `${baseUrl}/product-category/${catSlug}`,
        lastModified: lastMod,
        changeFrequency: 'daily',
        priority: 0.85,
      });
    });
  } catch (error) {
    console.error('Error fetching categories for sitemap:', error);
  }

  // 4. Product Slugs (/product/[slug])
  try {
    const products = await Product.find(
      { isActive: { $ne: false } },
      'slug _id updatedAt createdAt'
    ).lean();
    products.forEach((item: any) => {
      routes.push({
        url: `${baseUrl}/product/${item.slug || item._id}`,
        lastModified: safeDate(item.updatedAt || item.createdAt, LAST_LAYOUT_UPDATE),
        changeFrequency: 'weekly',
        priority: 0.85,
      });
    });
  } catch (error) {
    console.error('Error fetching products for sitemap:', error);
  }

  // 5. Dynamic Blog & Floral Care Guides (/blog/[slug])
  try {
    const dbBlogs = await Blog.find(
      { isPublished: true, 'seo.noIndex': { $ne: true } },
      'slug updatedAt publishedAt createdAt'
    ).lean();
    const blogList =
      dbBlogs && dbBlogs.length > 0
        ? dbBlogs
        : DEFAULT_BLOGS.filter((b) => b.isPublished && !b.seo?.noIndex);

    blogList.forEach((b: any) => {
      routes.push({
        url: `${baseUrl}/blog/${b.slug}`,
        lastModified: safeDate(b.updatedAt || b.publishedAt || b.createdAt, LAST_LAYOUT_UPDATE),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    });
  } catch (error) {
    DEFAULT_BLOGS.filter((b) => b.isPublished && !b.seo?.noIndex).forEach((b) => {
      routes.push({
        url: `${baseUrl}/blog/${b.slug}`,
        lastModified: LAST_LAYOUT_UPDATE,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    });
  }

  return routes;
}
