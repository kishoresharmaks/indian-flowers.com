import { cache } from 'react';
import connectToDatabase from '@/lib/db';
import Banner from '@/models/Banner';
import Category from '@/models/Category';
import Product from '@/models/Product';
import Review from '@/models/Review';
import Settings, {
  DEFAULT_DELIVERY_MODES,
  DEFAULT_PICKUP_HUBS,
  IDeliveryMode,
  IPickupHub,
} from '@/models/Settings';
import { DEFAULT_CUSTOMER_REVIEWS, ReviewItem } from '@/lib/defaultReviews';
import { CANONICAL_STOREFRONT_CATEGORIES } from '@/lib/storefrontDefaults';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';

export interface PublicStorefrontSettings {
  siteName: string;
  tagline: string;
  businessName: string;
  domain: string;
  contactEmail: string;
  contactPhone: string;
  whatsappPhone?: string;
  currency: string;
  locale: string;
  logoDataUrl: string;
  faviconDataUrl: string;
  companyAddress?: string;
  companyCity?: string;
  companyState?: string;
  companyZip?: string;
  companyCountry?: string;
  deliveryModes: IDeliveryMode[];
  pickupHubs: IPickupHub[];
  activePaymentGateway?: 'stripe' | 'razorpay';
  enableRazorpay: boolean;
  razorpayKeyId?: string;
  enableCOD: boolean;
  loyaltyEnabled?: boolean;
  loyaltySpendAmount?: number;
  loyaltyPointsEarned?: number;
  loyaltyRedemptionEnabled?: boolean;
  loyaltyPointsPerDollar?: number;
  loyaltyMinPointsToRedeem?: number;
  loyaltyMaxRedemptionPercent?: number;
  tawkEnabled?: boolean;
  tawkPropertyId?: string;
  tawkWidgetId?: string;
}

export interface StorefrontSubcategoryWithCount {
  _id?: string;
  name: string;
  slug: string;
  image?: string;
  count: number;
}

export interface StorefrontCategoryWithCount {
  _id?: string;
  name: string;
  slug: string;
  image?: string;
  order?: number;
  showOnHome?: boolean;
  count: number;
  subcategories: StorefrontSubcategoryWithCount[];
}

export function sanitizePublicSettings(raw: any): PublicStorefrontSettings | null {
  if (!raw) return null;
  const deliveryModes =
    Array.isArray(raw.deliveryModes) && raw.deliveryModes.length > 0
      ? raw.deliveryModes
      : DEFAULT_DELIVERY_MODES;
  const pickupHubs =
    Array.isArray(raw.pickupHubs) && raw.pickupHubs.length > 0
      ? raw.pickupHubs
      : DEFAULT_PICKUP_HUBS;

  const dto: PublicStorefrontSettings = {
    siteName: raw.siteName || 'The Indian Flowers',
    tagline: raw.tagline || 'Fresh and Quality Garlands Delivered Promptly Across USA',
    businessName: raw.businessName || 'The Indian Flowers LLC',
    domain: raw.domain || 'indian-flowers.com',
    contactEmail: raw.contactEmail || 'indianflowersorder@gmail.com',
    contactPhone: raw.contactPhone || '+1 (909) 379-3678',
    whatsappPhone: raw.whatsappPhone || '+1 (909) 834-1722',
    currency: raw.currency || 'USD',
    locale: raw.locale || 'en-US',
    logoDataUrl: raw.logoDataUrl || '/the-indian-flowers-logo.webp',
    faviconDataUrl: raw.faviconDataUrl || '/the-indian-flowers-emblem.webp',
    companyAddress: raw.companyAddress || '14922 Bobcat lane',
    companyCity: raw.companyCity || 'Fontana',
    companyState: raw.companyState || 'CA',
    companyZip: raw.companyZip || '92336',
    companyCountry: raw.companyCountry || 'United States',
    deliveryModes,
    pickupHubs,
    activePaymentGateway: raw.activePaymentGateway || 'stripe',
    enableRazorpay: Boolean(raw.enableRazorpay),
    ...(raw.razorpayKeyId ? { razorpayKeyId: raw.razorpayKeyId } : {}),
    enableCOD: raw.enableCOD !== false,
    loyaltyEnabled: Boolean(raw.loyaltyEnabled),
    loyaltySpendAmount: raw.loyaltySpendAmount,
    loyaltyPointsEarned: raw.loyaltyPointsEarned,
    loyaltyRedemptionEnabled: Boolean(raw.loyaltyRedemptionEnabled),
    loyaltyPointsPerDollar: raw.loyaltyPointsPerDollar,
    loyaltyMinPointsToRedeem: raw.loyaltyMinPointsToRedeem,
    loyaltyMaxRedemptionPercent: raw.loyaltyMaxRedemptionPercent,
    tawkEnabled: raw.tawkEnabled !== false,
    tawkPropertyId: raw.tawkPropertyId,
    tawkWidgetId: raw.tawkWidgetId,
  };

  return JSON.parse(JSON.stringify(dto));
}

export const getPublicStorefrontSettings = cache(
  async (): Promise<PublicStorefrontSettings | null> => {
    try {
      await connectToDatabase();
      const raw = await Settings.findOne({ key: 'global' }).lean();
      if (!raw) {
        return sanitizePublicSettings({
          deliveryModes: DEFAULT_DELIVERY_MODES,
          pickupHubs: DEFAULT_PICKUP_HUBS,
        });
      }
      return sanitizePublicSettings(raw);
    } catch (err) {
      console.warn('Could not load storefront settings from DB:', err);
      return sanitizePublicSettings({
        deliveryModes: DEFAULT_DELIVERY_MODES,
        pickupHubs: DEFAULT_PICKUP_HUBS,
      });
    }
  }
);

/**
 * Single-pass $facet / $group aggregation replacing N+1 Category/Subcategory Product.countDocuments loops.
 */
export const getStorefrontCategories = cache(async (): Promise<{
  mainCategories: StorefrontCategoryWithCount[];
  allCount: number;
}> => {
  try {
    await connectToDatabase();

    const [rawCategories, facetRows] = await Promise.all([
      Category.find({}).sort({ order: 1, name: 1 }).lean(),
      Product.aggregate([
        {
          $match: {
            isActive: { $ne: false },
            isSeoLanding: { $ne: true },
            hideFromHome: { $ne: true },
          },
        },
        {
          $facet: {
            total: [{ $count: 'count' }],
            byCategory: [
              { $unwind: { path: '$categories', preserveNullAndEmptyArrays: false } },
              {
                $group: {
                  _id: { $toLower: { $trim: { input: { $ifNull: ['$categories.slug', ''] } } } },
                  uniqueProducts: { $addToSet: '$_id' },
                },
              },
              { $project: { _id: 1, count: { $size: '$uniqueProducts' } } },
            ],
            byPrimarySlugAndSub: [
              {
                $group: {
                  _id: {
                    catSlug: { $toLower: { $trim: { input: { $ifNull: ['$categorySlug', ''] } } } },
                    subName: { $toLower: { $trim: { input: { $ifNull: ['$subcategory', ''] } } } },
                    subSlug: {
                      $toLower: { $trim: { input: { $ifNull: ['$subcategorySlug', ''] } } },
                    },
                  },
                  count: { $sum: 1 },
                },
              },
            ],
          },
        },
      ]),
    ]);

    const facet = facetRows?.[0] || {};
    const allCount = Number(facet.total?.[0]?.count || 0);

    const catCountMap = new Map<string, number>();
    for (const row of facet.byCategory || []) {
      if (row?._id) {
        catCountMap.set(String(row._id).toLowerCase(), Number(row.count || 0));
      }
    }

    const subRows: Array<{
      catSlug: string;
      subName: string;
      subSlug: string;
      count: number;
    }> = (facet.byPrimarySlugAndSub || []).map((row: any) => ({
      catSlug: String(row?._id?.catSlug || '').toLowerCase(),
      subName: String(row?._id?.subName || '').toLowerCase(),
      subSlug: String(row?._id?.subSlug || '').toLowerCase(),
      count: Number(row?.count || 0),
    }));

    const sourceCategories =
      Array.isArray(rawCategories) && rawCategories.length > 0
        ? rawCategories
        : CANONICAL_STOREFRONT_CATEGORIES;

    const mainCategories: StorefrontCategoryWithCount[] = sourceCategories.map((cat: any) => {
      const catSlug = (cat.slug || sanitizeCategorySlug(cat.name)).toLowerCase();
      const mainCatCount = catCountMap.get(catSlug) || 0;

      const subcategoriesWithCounts: StorefrontSubcategoryWithCount[] = (
        cat.subcategories || []
      ).map((sub: any) => {
        const subSlug = (sub.slug || sanitizeCategorySlug(sub.name)).toLowerCase();
        const subNameLower = String(sub.name || '').trim().toLowerCase();
        const subSlugSpaces = subSlug.replace(/-/g, ' ');
        const singularSlug = subSlug.endsWith('s') ? subSlug.slice(0, -1) : subSlug;
        const pluralSlug = subSlug.endsWith('s') ? subSlug : `${subSlug}s`;

        let subCount = 0;
        for (const r of subRows) {
          if (r.catSlug !== catSlug) continue;
          const matchesName =
            r.subName && (r.subName === subNameLower || r.subName === subSlugSpaces);
          const matchesSlug =
            r.subSlug &&
            (r.subSlug === subSlug || r.subSlug === singularSlug || r.subSlug === pluralSlug);
          if (matchesName || matchesSlug) {
            subCount += r.count;
          }
        }

        return {
          _id: sub._id ? sub._id.toString() : subSlug,
          name: sub.name,
          slug: subSlug,
          image: sub.image || '',
          count: subCount,
        };
      });

      return {
        _id: cat._id ? cat._id.toString() : catSlug,
        name: cat.name,
        slug: catSlug,
        image: cat.image || '',
        order: typeof cat.order === 'number' ? cat.order : 0,
        showOnHome: Boolean(cat.showOnHome),
        count: mainCatCount,
        subcategories: subcategoriesWithCounts,
      };
    });

    return {
      mainCategories: JSON.parse(JSON.stringify(mainCategories)),
      allCount,
    };
  } catch (err) {
    console.warn('Could not load storefront categories aggregation, using fallback:', err);
    return {
      mainCategories: CANONICAL_STOREFRONT_CATEGORIES.map((c) => ({
        ...c,
        count: 0,
        subcategories: c.subcategories.map((s) => ({ ...s, count: 0 })),
      })),
      allCount: 0,
    };
  }
});

export const getStorefrontReviews = cache(async (): Promise<ReviewItem[]> => {
  try {
    await connectToDatabase();
    const dbReviews = await Review.find({ featured: { $ne: false } })
      .select('-avatar')
      .sort({ order: 1, createdAt: -1 })
      .lean();
    if (Array.isArray(dbReviews) && dbReviews.length > 0) {
      return JSON.parse(JSON.stringify(dbReviews));
    }
    return DEFAULT_CUSTOMER_REVIEWS.map(({ avatar: _avatar, ...rest }) => rest);
  } catch (err) {
    console.warn('Could not load reviews from DB, using default reviews:', err);
    return DEFAULT_CUSTOMER_REVIEWS.map(({ avatar: _avatar, ...rest }) => rest);
  }
});

const HOME_CAROUSEL_PRODUCT_LIMIT = 12;

export const getStorefrontHomeData = cache(async () => {
  try {
    await connectToDatabase();
    const [rawBanners, rawCategories, rawProducts, reviews, settings] = await Promise.all([
      Banner.find({ active: { $ne: false } }).sort({ order: 1, createdAt: -1 }).lean(),
      Category.find({}).sort({ order: 1, name: 1 }).lean(),
      Product.find({
        isActive: { $ne: false },
        isSeoLanding: { $ne: true },
        hideFromHome: { $ne: true },
      })
        .select(
          '_id name slug wpId image mrp price discount quantity category categorySlug parentCategorySlug subcategory subcategorySlug rating reviewsCount isActive isSeoLanding hideFromHome variants createdAt'
        )
        .sort({ createdAt: -1 })
        .lean(),
      getStorefrontReviews(),
      getPublicStorefrontSettings(),
    ]);

    const normalizedCategories =
      Array.isArray(rawCategories) && rawCategories.length > 0
        ? JSON.parse(JSON.stringify(rawCategories))
        : CANONICAL_STOREFRONT_CATEGORIES;

    // Cap products per visible home category to keep SSR HTML & DOM lightweight while preserving full carousels
    const categoryBuckets = new Map<string, number>();
    const homeCategoryAliasToCanonical = new Map<string, string>();
    for (const cat of normalizedCategories) {
      if (cat?.showOnHome === false) continue;
      const canonical = String(cat?.slug || cat?.name || '').trim().toLowerCase();
      if (!canonical) continue;
      if (cat?.name) homeCategoryAliasToCanonical.set(String(cat.name).trim().toLowerCase(), canonical);
      if (cat?.slug) {
        const s = String(cat.slug).trim().toLowerCase();
        homeCategoryAliasToCanonical.set(s, canonical);
        homeCategoryAliasToCanonical.set(s.replace(/-/g, ' '), canonical);
        homeCategoryAliasToCanonical.set(s.replace(/-/g, ' & '), canonical);
      }
    }

    const cappedProducts: any[] = [];
    for (const p of rawProducts || []) {
      const candidateKeys = new Set<string>();
      for (const rawKey of [p.category, p.categorySlug, p.parentCategorySlug]) {
        if (!rawKey) continue;
        const lower = String(rawKey).trim().toLowerCase();
        candidateKeys.add(lower);
        candidateKeys.add(lower.replace(/-/g, ' '));
        candidateKeys.add(lower.replace(/-/g, ' & '));
      }

      let bucketKey: string | null = null;
      for (const k of candidateKeys) {
        const mapped = homeCategoryAliasToCanonical.get(k);
        if (mapped) {
          bucketKey = mapped;
          break;
        }
      }
      if (!bucketKey) {
        bucketKey = String(p.categorySlug || p.category || '').trim().toLowerCase();
      }
      if (!bucketKey) continue;

      const currentCount = categoryBuckets.get(bucketKey) || 0;
      if (currentCount < HOME_CAROUSEL_PRODUCT_LIMIT) {
        cappedProducts.push(p);
        categoryBuckets.set(bucketKey, currentCount + 1);
      }
    }

    return {
      banners: rawBanners ? JSON.parse(JSON.stringify(rawBanners)) : [],
      categories: normalizedCategories,
      products: JSON.parse(JSON.stringify(cappedProducts)),
      reviews,
      settings,
    };
  } catch (err) {
    console.error('Failed to load storefront home data on SSR:', err);
    return {
      banners: [],
      categories: CANONICAL_STOREFRONT_CATEGORIES,
      products: [],
      reviews: DEFAULT_CUSTOMER_REVIEWS,
      settings: sanitizePublicSettings({
        deliveryModes: DEFAULT_DELIVERY_MODES,
        pickupHubs: DEFAULT_PICKUP_HUBS,
      }),
    };
  }
});
