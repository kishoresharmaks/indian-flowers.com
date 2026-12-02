'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingCart, Heart, Share2, Check, Flower2 } from 'lucide-react';
import { formatCurrency } from '@/lib/currency';
import { DEFAULT_FLORAL_PLACEHOLDER } from '@/lib/placeholderImage';
import { openProductShareModal } from '@/components/ProductShareModal';
import Badge from '../ui/Badge';
import {
  adaptProductForCard,
  formatVariantPriceLabel,
} from '../../../shared/data-adapters/catalogAdapter';
import type {
  StorefrontProduct,
  StorefrontProductVariant,
} from '../../../shared/contracts/storefront';

export interface V2ProductCardProps {
  product: StorefrontProduct;
  onAddToCart: (product: StorefrontProduct, variant?: StorefrontProductVariant) => void;
  onProductClick?: (product: StorefrontProduct) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (product: StorefrontProduct) => void;
  onShare?: (product: StorefrontProduct) => void;
  headingTag?: 'h2' | 'h3';
}

export default function ProductCard({
  product,
  onAddToCart,
  onProductClick,
  isWishlisted,
  onToggleWishlist,
  onShare,
  headingTag = 'h3',
}: V2ProductCardProps) {
  const HeadingTag = headingTag;
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [localFavorite, setLocalFavorite] = useState(false);
  const [showVariants, setShowVariants] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [product.image]);

  const isFavorite = isWishlisted !== undefined ? isWishlisted : localFavorite;
  const vm = adaptProductForCard(product);
  const isModalTrigger = Boolean(onProductClick);

  const openProduct = (e?: React.MouseEvent) => {
    if (onProductClick) {
      if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) {
        return;
      }
      e?.preventDefault();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('hide-lotus-loader'));
      }
      onProductClick(product);
    }
  };

  const handleAddToCart = async (variant?: StorefrontProductVariant) => {
    if (variant && (!variant.price || variant.price <= 0 || !variant.mrp || variant.mrp <= 0)) {
      if (onProductClick) {
        onProductClick(product);
      } else {
        window.location.href = vm.href;
      }
      return;
    }

    setIsAdding(true);
    try {
      onAddToCart(product, variant);
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1600);
    } finally {
      setIsAdding(false);
      setShowVariants(false);
    }
  };

  const handleCartButtonClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (vm.isCustomOrder) {
      if (onProductClick) {
        onProductClick(product);
      } else {
        window.location.href = vm.href;
      }
      return;
    }

    if (vm.isOutOfStock || isAdding) return;

    if (vm.hasVariants) {
      if (onProductClick) {
        onProductClick(product);
      } else {
        setShowVariants((prev) => !prev);
      }
    } else {
      handleAddToCart();
    }
  };

  const handleShareClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onShare) {
      onShare(product);
      return;
    }
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://indian-flowers.com';
    const shareUrl = `${origin}${vm.href}`;
    const priceText =
      product.price && product.price > 0 ? formatCurrency(product.price) : 'Price on Request';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${product.name} — ${priceText} | Indian-Flowers.com`,
          text: `${product.name} — ${priceText}`,
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    openProductShareModal(product);
  };

  return (
    <article
      data-no-loader={isModalTrigger ? 'true' : undefined}
      onMouseEnter={() => {
        if (isModalTrigger) {
          import('@/components/ProductQuickViewModal');
        }
      }}
      className="group sf-v2-card-product h-full flex flex-col justify-between overflow-hidden relative"
    >
      {/* Image Frame */}
      <div className="relative aspect-square w-full overflow-hidden bg-[var(--sf-v2-ivory)]">
        <Link
          href={vm.href}
          onClick={openProduct}
          data-no-loader={isModalTrigger ? 'true' : undefined}
          className="block w-full h-full relative"
        >
          <Image
            src={imgError || !product.image ? DEFAULT_FLORAL_PLACEHOLDER : vm.imageSrc}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            quality={70}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Availability / Discount Badge */}
        {vm.isOutOfStock ? (
          <div className="absolute top-2.5 left-2.5 z-10">
            <Badge variant="soldout">Sold out</Badge>
          </div>
        ) : vm.discountPercent > 0 ? (
          <div className="absolute top-2.5 left-2.5 z-10">
            <Badge variant="rose">{vm.discountPercent}% OFF</Badge>
          </div>
        ) : null}

        {/* Wishlist & Share Actions */}
        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1.5 items-center">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onToggleWishlist) {
                onToggleWishlist(product);
              } else {
                setLocalFavorite((prev) => !prev);
              }
            }}
            aria-label={isFavorite ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={isFavorite}
            className={`w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs border border-[var(--sf-v2-border)] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${
              isFavorite
                ? 'text-[var(--sf-v2-rose-700)]'
                : 'text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-rose-700)]'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${isFavorite ? 'fill-[var(--sf-v2-rose-700)]' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleShareClick}
            aria-label={`Share ${product.name}`}
            className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-xs border border-[var(--sf-v2-border)] flex items-center justify-center text-[var(--sf-v2-text)] hover:text-[var(--sf-v2-brand-900)] transition-transform hover:scale-105 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Details & Price Action Row */}
      <div className="flex flex-1 flex-col p-3 sm:p-4 justify-between gap-2.5">
        <div className="space-y-1 text-left">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--sf-v2-text-muted)] truncate">
            {vm.categoryLabel}
          </p>
          <Link
            href={vm.href}
            onClick={openProduct}
            data-no-loader={isModalTrigger ? 'true' : undefined}
            className="block group/title"
          >
            <HeadingTag className="text-[13.5px] sm:text-[15px] font-semibold text-[var(--sf-v2-text)] group-hover/title:text-[var(--sf-v2-brand-900)] leading-[1.4] tracking-[-0.015em] line-clamp-2 min-h-[38px] sm:min-h-[42px]">
              {product.name}
            </HeadingTag>
          </Link>
        </div>

        <div className="pt-2.5 border-t border-[var(--sf-v2-border)] flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1 text-left">
            {vm.isCustomOrder ? (
              <span className="text-xs sm:text-sm font-bold text-[var(--sf-v2-brand-900)] whitespace-nowrap">
                Price on Request
              </span>
            ) : vm.isPriceRange ? (
              <span className="text-sm sm:text-base font-bold text-[var(--sf-v2-brand-950)] tabular-nums whitespace-nowrap">
                {vm.formattedPriceRange}
              </span>
            ) : (
              <div className="flex flex-col">
                <span className="text-sm sm:text-base font-bold text-[var(--sf-v2-brand-950)] tabular-nums whitespace-nowrap">
                  {vm.formattedCurrentPrice}
                </span>
                {vm.originalPrice > vm.currentPrice && (
                  <span className="text-[11px] text-[var(--sf-v2-text-subtle)] line-through tabular-nums whitespace-nowrap">
                    {vm.formattedOriginalPrice}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCartButtonClick}
            disabled={!vm.isCustomOrder && (vm.isOutOfStock || isAdding)}
            aria-label={
              vm.isCustomOrder
                ? `Request custom order for ${product.name}`
                : `Add ${product.name} to cart`
            }
            title={
              vm.isCustomOrder
                ? 'Custom Order on Request'
                : vm.hasVariants
                ? 'Choose options'
                : 'Add to cart'
            }
            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              vm.isCustomOrder
                ? 'bg-[var(--sf-v2-brand-950)] hover:bg-[var(--sf-v2-brand-800)] text-amber-300'
                : vm.isOutOfStock
                ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                : justAdded
                ? 'bg-[var(--sf-v2-brand-700)] text-white scale-105'
                : 'bg-[var(--sf-v2-brand-950)] hover:bg-[var(--sf-v2-brand-800)] text-white'
            }`}
          >
            {vm.isCustomOrder ? (
              <Flower2 className="w-4 h-4" aria-hidden="true" />
            ) : justAdded ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Inline Variant Selector (standalone fallback when no modal handler is passed) */}
        {vm.hasVariants && showVariants && (
          <div className="pt-2 border-t border-[var(--sf-v2-border)] space-y-1.5 text-left">
            <p className="text-[10.5px] font-semibold text-[var(--sf-v2-text-muted)]">
              Select an option:
            </p>
            {product.variants!.map((variant) => (
              <button
                key={variant.name}
                type="button"
                onClick={() => handleAddToCart(variant)}
                className="flex w-full items-center justify-between rounded-lg border border-[var(--sf-v2-border)] bg-[var(--sf-v2-surface)] px-2.5 py-1.5 text-left text-[11px] font-medium text-[var(--sf-v2-text)] hover:border-[var(--sf-v2-brand-700)] hover:bg-[var(--sf-v2-surface-tinted)] cursor-pointer"
              >
                <span className="truncate pr-2">{variant.name}</span>
                <span className="shrink-0 font-bold tabular-nums text-[var(--sf-v2-brand-900)]">
                  {formatVariantPriceLabel(variant.price, variant.mrp)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
