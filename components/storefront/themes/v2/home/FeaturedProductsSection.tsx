'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading';
import EmptyState from '../ui/EmptyState';
import Button from '../ui/Button';
import ProductCard from '../product/ProductCard';
import type {
  StorefrontProduct,
  StorefrontProductVariant,
} from '../../../shared/contracts/storefront';

export interface V2FeaturedProductsSectionProps {
  products: StorefrontProduct[];
  searchQuery: string;
  filteredSearchProducts: StorefrontProduct[];
  onClearSearch: () => void;
  wishlist: StorefrontProduct[];
  onToggleWishlist: (product: StorefrontProduct) => void;
  onAddToCart: (product: StorefrontProduct, variant?: StorefrontProductVariant) => void;
  onProductClick: (product: StorefrontProduct) => void;
}

export default function FeaturedProductsSection({
  products,
  searchQuery,
  filteredSearchProducts,
  onClearSearch,
  wishlist,
  onToggleWishlist,
  onAddToCart,
  onProductClick,
}: V2FeaturedProductsSectionProps) {
  const isSearching = Boolean(searchQuery.trim());

  const featuredProducts = useMemo(() => {
    const visible = products.filter((p) => !p.isSeoLanding && !p.hideFromHome);
    const inStock = visible.filter((p) => p.quantity > 0);
    const pool = inStock.length >= 4 ? inStock : visible;
    return pool.slice(0, 8);
  }, [products]);

  if (isSearching) {
    return (
      <section className="py-10 sm:py-14 bg-[var(--sf-v2-surface)] border-b border-[var(--sf-v2-border-warm)]">
        <div className="sf-v2-container space-y-6">
          <SectionHeading
            eyebrow="Search Results"
            title={`Results for “${searchQuery}”`}
            subtitle={`Showing ${filteredSearchProducts.length} matching floral ${
              filteredSearchProducts.length === 1 ? 'product' : 'products'
            }`}
            actions={
              <Button variant="secondary" size="sm" onClick={onClearSearch} className="!rounded-full">
                Clear Search
              </Button>
            }
          />

          {filteredSearchProducts.length === 0 ? (
            <EmptyState
              icon={<Search className="w-5 h-5" aria-hidden="true" />}
              eyebrow="No Matches Found"
              title={`No flowers found matching “${searchQuery}”`}
              description="Try searching for jasmine, rose garland, mango leaves, or explore all storefront collections."
              actionLabel="Clear Search & View All"
              onAction={onClearSearch}
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
              {filteredSearchProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  isWishlisted={wishlist.some((w) => w._id === product._id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                  onProductClick={onProductClick}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (featuredProducts.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="v2-featured-products-heading"
      className="py-10 sm:py-16 bg-[var(--sf-v2-surface)] border-b border-[var(--sf-v2-border-warm)]"
    >
      <div className="sf-v2-container space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Selected Botanical Picks"
          title="Featured Flowers & Garlands"
          subtitle="Handcrafted daily essentials, fresh loose flowers, and signature wedding garlands ready for nationwide cold-chain dispatch."
          actions={
            <Link
              href="/shop"
              className="sf-v2-btn sf-v2-btn-secondary px-4 py-2 text-xs !rounded-full"
            >
              <span>Shop Full Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          }
        />

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              isWishlisted={wishlist.some((w) => w._id === product._id)}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
              onProductClick={onProductClick}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
