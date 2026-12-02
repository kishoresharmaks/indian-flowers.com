'use client';

import React from 'react';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';
import ProductCarousel from '../product/ProductCarousel';
import type {
  StorefrontCategory,
  StorefrontProduct,
  StorefrontProductVariant,
} from '../../../shared/contracts/storefront';

export interface CategoryPresentationMeta {
  eyebrow: string;
  title: string;
  description: string;
}

export interface V2EditorialCollectionsSectionProps {
  categories: StorefrontCategory[];
  loadingProducts: boolean;
  getProductsForCategory: (categoryName: string) => StorefrontProduct[];
  getCategoryMeta: (categoryName: string) => CategoryPresentationMeta;
  wishlist: StorefrontProduct[];
  onToggleWishlist: (product: StorefrontProduct) => void;
  onAddToCart: (product: StorefrontProduct, variant?: StorefrontProductVariant) => void;
  onProductClick: (product: StorefrontProduct) => void;
}

export default function EditorialCollectionsSection({
  categories,
  loadingProducts,
  getProductsForCategory,
  getCategoryMeta,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onProductClick,
}: V2EditorialCollectionsSectionProps) {
  const homeCategories = categories.filter((c) => c.showOnHome !== false);

  if (homeCategories.length === 0 && !loadingProducts) {
    return null;
  }

  return (
    <section
      aria-label="Floral Collections by Category"
      className="py-6 sm:py-10 bg-[var(--sf-v2-ivory)] border-b border-[var(--sf-v2-border-warm)]"
    >
      <div className="sf-v2-container space-y-6 sm:space-y-8">
        {homeCategories.map((category, idx) => {
          const catProducts = getProductsForCategory(category.name);
          if (catProducts.length === 0 && !loadingProducts) return null;

          const meta = getCategoryMeta(category.name);
          const slug = category.slug || sanitizeCategorySlug(category.name);

          return (
            <div
              key={category._id || slug || category.name}
              id={`category-${slug}`}
              className={`scroll-mt-24 sm:scroll-mt-28 ${
                idx > 0 ? 'pt-6 sm:pt-8 border-t border-[var(--sf-v2-border-warm)]' : ''
              }`}
              style={
                idx > 0
                  ? { contentVisibility: 'auto', containIntrinsicSize: '1px 520px' }
                  : undefined
              }
            >
              <ProductCarousel
                products={catProducts}
                eyebrow={meta.eyebrow}
                title={meta.title || category.name}
                subtitle={meta.description}
                categorySlug={slug}
                categoryName={category.name}
                showShopAll={true}
                wishlist={wishlist}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
                onProductClick={onProductClick}
                loading={loadingProducts}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
