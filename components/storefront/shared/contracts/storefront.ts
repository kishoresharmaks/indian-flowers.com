/**
 * Storefront Shared Component Contracts
 *
 * Canonical TypeScript interfaces matching existing v1 data structures,
 * server loaders, and event callbacks without duplicating business logic.
 */

import type { Product, ProductVariant } from '@/components/ProductCard';
import type { HeaderCategoryItem, HeaderSubcategoryItem } from '@/components/Header';
import type { HeroSlide } from '@/components/HeroSection';
import type { IDeliveryMode, IPickupHub } from '@/lib/delivery';
import type { ReviewItem } from '@/lib/defaultReviews';
import type { PublicStorefrontSettings } from '@/lib/storefrontData';

export type StorefrontProduct = Product;
export type StorefrontProductVariant = ProductVariant;
export type StorefrontCategory = HeaderCategoryItem;
export type StorefrontSubcategory = HeaderSubcategoryItem;
export type StorefrontBanner = HeroSlide;
export type StorefrontReview = ReviewItem;
export type StorefrontPublicSettings = PublicStorefrontSettings;
export type StorefrontDeliveryMode = IDeliveryMode;
export type StorefrontPickupHub = IPickupHub;

export interface StorefrontCustomer {
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  loyaltyPoints?: number;
}

export interface StorefrontCartCallbacks {
  onAddToCart: (product: StorefrontProduct, variant?: StorefrontProductVariant) => void;
}

export interface StorefrontWishlistCallbacks {
  wishlist?: StorefrontProduct[];
  onToggleWishlist?: (product: StorefrontProduct) => void;
}

export interface StorefrontNavCallbacks {
  onSelectCategory?: (category: string, subcategory?: string) => void;
  onSearchChange?: (query: string) => void;
  onCartClick?: () => void;
  onWishlistClick?: () => void;
  onTrackClick?: () => void;
  onMenuToggle?: (isOpen: boolean) => void;
}

export interface StorefrontHeaderProps extends StorefrontNavCallbacks {
  cartItemCount?: number;
  wishlistCount?: number;
  searchQuery?: string;
  categories?: StorefrontCategory[];
  selectedCategory?: string;
  selectedSubcategory?: string;
  storeName?: string;
  storeTagline?: string;
  storePhone?: string;
  storeEmail?: string;
  customer?: StorefrontCustomer | null;
  onCustomerChange?: (customer: StorefrontCustomer | null) => void;
}

export interface StorefrontFooterProps {
  categories?: { _id?: string; name: string; slug?: string }[];
  onSelectCategory?: (category: string) => void;
  onTrackOrderClick?: () => void;
  contactPhone?: string;
  contactEmail?: string;
  deliveryModes?: StorefrontDeliveryMode[];
  pickupHubs?: StorefrontPickupHub[];
}

export interface StorefrontMobileBottomNavProps {
  cartCount?: number;
  wishlistCount?: number;
  onOpenCart?: () => void;
  onOpenWishlist?: () => void;
  onOpenShop?: () => void;
  customer?: StorefrontCustomer | null;
  whatsappPhone?: string;
}
