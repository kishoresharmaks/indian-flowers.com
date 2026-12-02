'use client';

import React from 'react';
import { ArrowRight, Flower2 } from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import SectionHeading from '../ui/SectionHeading';
import type { StorefrontCategory } from '../../../shared/contracts/storefront';

export interface V2OccasionShowcaseProps {
  weddingCategory?: StorefrontCategory;
  poojaCategory?: StorefrontCategory;
  onSelectCategory: (categoryName: string) => void;
}

export default function OccasionShowcase({
  weddingCategory,
  poojaCategory,
  onSelectCategory,
}: V2OccasionShowcaseProps) {
  if (!weddingCategory && !poojaCategory) {
    return null;
  }

  return (
    <section
      aria-labelledby="v2-occasion-showcase-heading"
      className="py-12 sm:py-16 bg-[var(--sf-v2-surface)] border-b border-[var(--sf-v2-border-warm)]"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '1px 420px' }}
    >
      <div className="sf-v2-container space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Curated For Sacred Moments"
          title="Seasonal & Occasion Collections"
          subtitle="Handcrafted wedding garlands, auspicious housewarming torans, and daily pooja essentials delivered fresh."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7">
          {weddingCategory && (
            <div
              className={`${
                poojaCategory ? 'lg:col-span-7' : 'lg:col-span-12'
              } sf-v2-card-editorial overflow-hidden flex flex-col sm:flex-row items-stretch group`}
            >
              <div className="w-full sm:w-[56%] p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="botanical">
                      <Flower2 className="w-3 h-3" aria-hidden="true" />
                      <span>Traditional &amp; Custom</span>
                    </Badge>
                    <Badge variant="ivory">2.5 ft &bull; 3 ft &bull; 3.5 ft</Badge>
                  </div>
                  <h3 className="sf-v2-h3">{weddingCategory.name}</h3>
                  <p className="text-xs sm:text-sm text-[var(--sf-v2-text-muted)] leading-relaxed">
                    Handcrafted rose petal Jai Malas, fragrant jasmine strands, and temple garlands curated for sacred wedding rituals across the USA.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="deep"
                    size="sm"
                    onClick={() => onSelectCategory(weddingCategory.name)}
                    className="!rounded-full"
                  >
                    <span>Explore Garlands</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      document
                        .getElementById('custom-orders-section')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="!rounded-full"
                  >
                    Custom Pair Inquiry
                  </Button>
                </div>
              </div>

              <div className="w-full sm:w-[44%] relative min-h-[220px] overflow-hidden bg-[var(--sf-v2-ivory)]">
                <img
                  src="/images/banners/occasion-wedding-garlands-opt.webp?v=5"
                  alt={weddingCategory.name}
                  loading="lazy"
                  decoding="async"
                  width={500}
                  height={282}
                  className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
            </div>
          )}

          {poojaCategory && (
            <div
              className={`${
                weddingCategory ? 'lg:col-span-5' : 'lg:col-span-12'
              } rounded-[var(--sf-v2-radius-lg)] bg-[var(--sf-v2-rose-100)]/55 border border-[var(--sf-v2-rose-600)]/20 overflow-hidden flex flex-col sm:flex-row items-stretch group`}
              style={{ boxShadow: 'var(--sf-v2-shadow-card)' }}
            >
              <div className="w-full sm:w-[58%] p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <Badge variant="rose">
                    <Flower2 className="w-3 h-3" aria-hidden="true" />
                    <span>Daily Worship &amp; Decor</span>
                  </Badge>
                  <h3 className="sf-v2-h3">{poojaCategory.name}</h3>
                  <p className="text-xs sm:text-sm text-[var(--sf-v2-text-muted)] leading-relaxed">
                    Sacred lotus stems, fresh bilva, betel leaves, mango leaves, and vibrant loose marigolds for daily home puja rituals.
                  </p>
                </div>

                <div>
                  <Button
                    variant="deep"
                    size="sm"
                    onClick={() => onSelectCategory(poojaCategory.name)}
                    className="!rounded-full"
                  >
                    <span>Shop Pooja Essentials</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <div className="w-full sm:w-[42%] relative min-h-[220px] overflow-hidden bg-[var(--sf-v2-ivory)]">
                <img
                  src="/images/banners/occasion-pooja-box-opt.webp?v=5"
                  alt={poojaCategory.name}
                  loading="lazy"
                  decoding="async"
                  width={500}
                  height={282}
                  className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
