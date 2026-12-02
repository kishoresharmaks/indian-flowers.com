'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { sanitizeCategorySlug } from '@/lib/categoryHelpers';
import { sanitizeImageUrl } from '@/lib/imageUrl';
import { DEFAULT_FLORAL_PLACEHOLDER } from '@/lib/placeholderImage';
import { CANONICAL_STOREFRONT_CATEGORIES } from '@/lib/storefrontDefaults';
import SectionHeading from '../ui/SectionHeading';
import type { StorefrontCategory } from '../../../shared/contracts/storefront';

export interface V2FeaturedCategoriesProps {
  categories?: StorefrontCategory[];
  loading?: boolean;
  onSelectCategory?: (categoryName: string, slug?: string) => void;
}

export default function FeaturedCategories({
  categories = [],
  loading = false,
  onSelectCategory,
}: V2FeaturedCategoriesProps) {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const activeCategories =
    categories && categories.length > 0 ? categories : CANONICAL_STOREFRONT_CATEGORIES;

  return (
    <section
      aria-labelledby="v2-featured-categories-heading"
      className="py-10 sm:py-14 bg-[var(--sf-v2-ivory-soft)] border-b border-[var(--sf-v2-border-warm)]"
    >
      <div className="sf-v2-container space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Curated Floral Categories"
          title="Shop by Category"
          subtitle="Explore our handcrafted wedding garlands, fragrant jasmine strings, and sacred pooja foliage."
          actions={
            <Link
              href="/shop"
              className="sf-v2-btn sf-v2-btn-secondary px-4 py-2 text-xs !rounded-full"
            >
              <span>View All Categories</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          }
        />

        {loading && categories.length === 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="sf-v2-card-product overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-[var(--sf-v2-ivory)]" />
                <div className="p-3.5 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-[var(--sf-v2-border-warm)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--sf-v2-border-warm)]" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
            {activeCategories.map((cat) => {
              const slug = cat.slug || sanitizeCategorySlug(cat.name);
              const key = cat._id || slug || cat.name;
              const imgSrc =
                brokenImages[key] || !cat.image
                  ? DEFAULT_FLORAL_PLACEHOLDER
                  : sanitizeImageUrl(cat.image);
              const subCount = Array.isArray(cat.subcategories) ? cat.subcategories.length : 0;

              return (
                <Link
                  key={key}
                  href={`/product-category/${encodeURIComponent(slug)}`}
                  onClick={(e) => {
                    if (onSelectCategory) {
                      e.preventDefault();
                      onSelectCategory(cat.name, slug);
                    }
                  }}
                  className="group sf-v2-card-product overflow-hidden flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--sf-v2-ivory)]">
                    <Image
                      src={imgSrc}
                      alt={cat.name}
                      fill
                      sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                      quality={70}
                      loading="lazy"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [key]: true }))
                      }
                      className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="p-3 sm:p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-[var(--sf-v2-brand-950)] truncate group-hover:text-[var(--sf-v2-brand-700)]">
                        {cat.name}
                      </h3>
                      <p className="text-[11px] text-[var(--sf-v2-text-muted)] mt-0.5">
                        {subCount > 0 ? `${subCount} collections` : 'Explore fresh florals'}
                      </p>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-900)] flex items-center justify-center shrink-0 group-hover:bg-[var(--sf-v2-brand-950)] group-hover:text-white transition-colors">
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
