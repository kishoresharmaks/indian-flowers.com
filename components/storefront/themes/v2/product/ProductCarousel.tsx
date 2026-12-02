'use client';

import React, { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading';
import ProductSkeleton from '../ui/ProductSkeleton';
import ProductCard from './ProductCard';
import type {
  StorefrontProduct,
  StorefrontProductVariant,
} from '../../../shared/contracts/storefront';

export interface V2ProductCarouselProps {
  products: StorefrontProduct[];
  eyebrow?: string;
  title: string;
  subtitle?: string;
  categorySlug?: string;
  categoryName?: string;
  showShopAll?: boolean;
  wishlist?: StorefrontProduct[];
  onToggleWishlist?: (product: StorefrontProduct) => void;
  onAddToCart: (product: StorefrontProduct, variant?: StorefrontProductVariant) => void;
  onProductClick?: (product: StorefrontProduct) => void;
  loading?: boolean;
  className?: string;
}

export default function ProductCarousel({
  products = [],
  eyebrow,
  title,
  subtitle,
  categorySlug,
  categoryName,
  showShopAll = true,
  wishlist = [],
  onToggleWishlist,
  onAddToCart,
  onProductClick,
  loading = false,
  className = '',
}: V2ProductCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(products.length > 1);
  const [snapEnabled, setSnapEnabled] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof IntersectionObserver === 'undefined') return;

    const childCount = track.children.length;
    const firstEl = track.firstElementChild;
    const lastCardEl =
      childCount >= 2 ? track.children[childCount - 2] : track.lastElementChild;
    if (!firstEl || !lastCardEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === firstEl) {
            setCanScrollLeft(!entry.isIntersecting);
          }
          if (entry.target === lastCardEl) {
            setCanScrollRight(!entry.isIntersecting);
          }
        }
      },
      { root: track, threshold: 0.92 }
    );

    observer.observe(firstEl);
    if (lastCardEl !== firstEl) {
      observer.observe(lastCardEl);
    } else {
      setCanScrollRight(false);
    }

    return () => observer.disconnect();
  }, [products.length, categorySlug, showShopAll]);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === 'left' ? -el.clientWidth * 0.75 : el.clientWidth * 0.75,
      behavior: 'smooth',
    });
  };

  if (loading && products.length === 0) {
    return (
      <div className={`py-6 sm:py-8 space-y-5 ${className}`.trim()}>
        <SectionHeading eyebrow={eyebrow} title={title} subtitle={subtitle} />
        <ProductSkeleton count={4} layout="row" />
      </div>
    );
  }

  if (products.length === 0) {
    return null;
  }

  return (
    <div className={`relative py-6 sm:py-8 ${className}`.trim()}>
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        className="mb-5 sm:mb-6"
        actions={
          <div className="flex items-center justify-between sm:justify-end gap-2.5">
            {categorySlug && showShopAll && (
              <Link
                href={`/product-category/${categorySlug}`}
                className="sf-v2-btn sf-v2-btn-secondary px-4 py-2 text-xs !rounded-full"
              >
                <span>Shop All</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                disabled={!canScrollLeft}
                aria-label={`Scroll ${title} left`}
                className="w-9 h-9 rounded-full border border-[var(--sf-v2-border-warm)] bg-[var(--sf-v2-surface)] text-[var(--sf-v2-brand-950)] hover:border-[var(--sf-v2-brand-700)] flex items-center justify-center transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronLeft className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                disabled={!canScrollRight}
                aria-label={`Scroll ${title} right`}
                className="w-9 h-9 rounded-full border border-[var(--sf-v2-border-warm)] bg-[var(--sf-v2-surface)] text-[var(--sf-v2-brand-950)] hover:border-[var(--sf-v2-brand-700)] flex items-center justify-center transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronRight className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        }
      />

      <div
        ref={trackRef}
        tabIndex={0}
        role="region"
        aria-label={`${title} product carousel`}
        onTouchStart={() => !snapEnabled && setSnapEnabled(true)}
        onPointerDown={() => !snapEnabled && setSnapEnabled(true)}
        className={`flex items-stretch gap-3 sm:gap-4 lg:gap-5 overflow-x-auto ${
          snapEnabled ? 'snap-x snap-proximity' : ''
        } pt-1 pb-4 -mx-1 px-1 sm:mx-0 sm:px-0 focus:outline-none scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]`}
      >
        {products.map((product) => {
          const isWishlisted = wishlist.some((w) => w._id === product._id);
          return (
            <div
              key={product._id}
              className={`w-[calc(50%-6px)] md:w-[calc(33.333%-12px)] lg:w-[calc(25%-15px)] 2xl:w-[calc(20%-16px)] shrink-0 ${
                snapEnabled ? 'snap-start' : ''
              } flex flex-col`}
            >
              <ProductCard
                product={product}
                isWishlisted={isWishlisted}
                onToggleWishlist={onToggleWishlist}
                onAddToCart={onAddToCart}
                onProductClick={onProductClick}
              />
            </div>
          );
        })}

        {categorySlug && showShopAll && (
          <div className="w-[calc(50%-6px)] md:w-[calc(33.333%-12px)] lg:w-[calc(25%-15px)] 2xl:w-[calc(20%-16px)] shrink-0 flex flex-col">
            <Link
              href={`/product-category/${categorySlug}`}
              className="sf-v2-card-editorial h-full min-h-[300px] sm:min-h-[360px] p-5 sm:p-6 flex flex-col items-center justify-center text-center border-dashed hover:border-[var(--sf-v2-brand-700)] transition-colors group"
            >
              <div className="w-12 h-12 rounded-full bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-950)] flex items-center justify-center mb-3 group-hover:bg-[var(--sf-v2-brand-950)] group-hover:text-white transition-colors">
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="sf-v2-eyebrow mb-1">Explore Complete Line</span>
              <h3 className="text-sm sm:text-base font-bold text-[var(--sf-v2-brand-950)] mb-2 line-clamp-2">
                All {categoryName || title}
              </h3>
              <p className="text-xs text-[var(--sf-v2-text-muted)] line-clamp-2 mb-4">
                Browse the complete collection with nationwide USA cold-chain delivery.
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--sf-v2-brand-900)] underline underline-offset-4">
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </Link>
          </div>
        )}

        <div className="w-1 shrink-0 sm:hidden" aria-hidden="true" />
      </div>
    </div>
  );
}
