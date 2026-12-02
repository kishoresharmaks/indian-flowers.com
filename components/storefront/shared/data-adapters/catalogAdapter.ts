/**
 * Storefront Pure Presentation Data Adapters
 *
 * Maps existing backend/DB product, category, and delivery structures into
 * presentation-ready view models without introducing business logic or mock data.
 */

import { formatCurrency } from '@/lib/currency';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';
import {
  DEFAULT_DELIVERY_MODES,
  DEFAULT_PICKUP_HUBS,
  IDeliveryMode,
  IPickupHub,
} from '@/lib/delivery';
import { sanitizeImageUrl } from '@/lib/imageUrl';
import { DEFAULT_FLORAL_PLACEHOLDER } from '@/lib/placeholderImage';
import { CANONICAL_STOREFRONT_CATEGORIES } from '@/lib/storefrontDefaults';
import type {
  StorefrontCategory,
  StorefrontProduct,
} from '../contracts/storefront';

export interface ProductCardViewModel {
  href: string;
  imageSrc: string;
  categoryLabel: string;
  isCustomOrder: boolean;
  isOutOfStock: boolean;
  hasVariants: boolean;
  currentPrice: number;
  originalPrice: number;
  minPrice: number;
  maxPrice: number;
  isPriceRange: boolean;
  discountPercent: number;
  formattedCurrentPrice: string;
  formattedOriginalPrice: string;
  formattedPriceRange: string;
}

function formatCompactPrice(val: number): string {
  if (typeof val !== 'number' || Number.isNaN(val)) return '$0';
  if (val % 1 === 0) {
    return `$${val.toLocaleString('en-US')}`;
  }
  return formatCurrency(val);
}

/**
 * Maps a StorefrontProduct into pure display fields preserving existing
 * custom-order, variant-range, discount, and stock rules.
 */
export function adaptProductForCard(product: StorefrontProduct): ProductCardViewModel {
  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const originalPrice = hasVariants ? product.variants![0]?.mrp || 0 : product.mrp || 0;
  const currentPrice = hasVariants ? product.variants![0]?.price || 0 : product.price || 0;
  const isCustomOrder =
    !currentPrice || currentPrice <= 0 || !originalPrice || originalPrice <= 0;

  let minPrice = currentPrice;
  let maxPrice = currentPrice;
  if (hasVariants && product.variants && product.variants.length > 1) {
    const validPrices = product.variants
      .map((v) => v.price)
      .filter((p) => typeof p === 'number' && p > 0);
    if (validPrices.length > 0) {
      minPrice = Math.min(...validPrices);
      maxPrice = Math.max(...validPrices);
    }
  }
  const isPriceRange = maxPrice > minPrice;

  const discountPercent =
    originalPrice > currentPrice
      ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
      : product.discount || 0;

  return {
    href: `/product/${product.slug || product._id}`,
    imageSrc: product.image ? sanitizeImageUrl(product.image) : DEFAULT_FLORAL_PLACEHOLDER,
    categoryLabel: product.category || 'Indian Wedding Garlands',
    isCustomOrder,
    isOutOfStock: product.quantity <= 0,
    hasVariants,
    currentPrice,
    originalPrice,
    minPrice,
    maxPrice,
    isPriceRange,
    discountPercent,
    formattedCurrentPrice: formatCurrency(currentPrice),
    formattedOriginalPrice: formatCurrency(originalPrice),
    formattedPriceRange: `${formatCompactPrice(minPrice)} – ${formatCompactPrice(maxPrice)}`,
  };
}

/**
 * Formats a single variant price label cleanly using USD currency formatter.
 */
export function formatVariantPriceLabel(price?: number, mrp?: number): string {
  if (!price || price <= 0 || !mrp || mrp <= 0) {
    return 'Custom Quote';
  }
  return formatCurrency(price);
}

/**
 * Normalizes navigation categories with slugs while preserving canonical fallbacks.
 */
export function adaptCategoriesForNav(
  categories?: StorefrontCategory[]
): StorefrontCategory[] {
  const source =
    categories && categories.length > 0 ? categories : CANONICAL_STOREFRONT_CATEGORIES;

  return source.map((cat) => ({
    ...cat,
    slug: cat.slug || sanitizeCategorySlug(cat.name),
    subcategories: Array.isArray(cat.subcategories)
      ? cat.subcategories.map((sub) => ({
          ...sub,
          slug: sub.slug || sanitizeCategorySlug(sub.name),
        }))
      : [],
  }));
}

/**
 * Extracts active pickup location labels from delivery modes without mutating backend state.
 */
export function adaptPickupLocations(modes?: IDeliveryMode[]): string[] {
  const source = modes && modes.length > 0 ? modes : DEFAULT_DELIVERY_MODES;
  const activePickup = source.filter((m) => m.type === 'pickup' && m.active !== false);
  const fallbackPickup = DEFAULT_DELIVERY_MODES.filter(
    (m) => m.type === 'pickup' && m.active !== false
  );
  const list = activePickup.length > 0 ? activePickup : fallbackPickup;

  const labels = list.map((mode) => {
    if (mode.pickupLocation && mode.pickupLocation.trim()) {
      return mode.pickupLocation.trim();
    }
    const cleaned = mode.name
      .replace(/Local\s*pickup/i, '')
      .replace(/[()]/g, '')
      .replace(/^[\s-]+|[\s-]+$/g, '')
      .trim();
    return cleaned || mode.name;
  });

  return Array.from(new Set(labels));
}

/**
 * Returns sorted, active pickup hubs for footer display.
 */
export function adaptActivePickupHubs(hubs?: IPickupHub[]): IPickupHub[] {
  const source = hubs && hubs.length > 0 ? hubs : DEFAULT_PICKUP_HUBS;
  return [...source]
    .filter((h) => h.active !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}
