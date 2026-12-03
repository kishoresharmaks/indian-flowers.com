'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Star, Quote, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import type { ReviewItem } from '@/lib/defaultReviews';
import SectionHeading from '../ui/SectionHeading';

export interface V2ReviewsShowcaseProps {
  initialReviews?: ReviewItem[];
}

export default function ReviewsShowcase({ initialReviews }: V2ReviewsShowcaseProps) {
  const hasInitial = Boolean(initialReviews && initialReviews.length > 0);
  const [reviews, setReviews] = useState<ReviewItem[]>(hasInitial ? initialReviews! : []);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialReviews && initialReviews.length > 0) {
      setReviews(initialReviews);
      return;
    }

    let isMounted = true;
    fetch('/api/reviews', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && Array.isArray(data.data) && data.data.length > 0) {
          setReviews(data.data);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [initialReviews]);

  if (!reviews || reviews.length === 0) {
    return null;
  }

  const averageRating = (
    reviews.reduce((sum, r) => sum + (r.rating || 5), 0) / reviews.length
  ).toFixed(1);

  const scrollTrack = (direction: 'left' | 'right') => {
    trackRef.current?.scrollBy({
      left: direction === 'left' ? -360 : 360,
      behavior: 'smooth',
    });
  };

  return (
    <section
      id="reviews-section"
      aria-label="Customer Reviews and Testimonials"
      className="py-12 sm:py-16 bg-[var(--sf-v2-ivory)] border-t border-[var(--sf-v2-border-warm)]"
    >
      <div className="sf-v2-container space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow={`Verified Family Stories • ${averageRating}/5 Average`}
          title="Trusted for Weddings, Pujas & Sacred Gatherings"
          subtitle="Real experiences from families across the United States who received our fresh garlands and flowers."
          actions={
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollTrack('left')}
                aria-label="Previous customer review"
                className="w-9 h-9 rounded-full border border-[var(--sf-v2-border-warm)] bg-[var(--sf-v2-surface)] text-[var(--sf-v2-brand-950)] hover:border-[var(--sf-v2-brand-700)] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack('right')}
                aria-label="Next customer review"
                className="w-9 h-9 rounded-full border border-[var(--sf-v2-border-warm)] bg-[var(--sf-v2-surface)] text-[var(--sf-v2-brand-950)] hover:border-[var(--sf-v2-brand-700)] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
            </div>
          }
        />

        <div
          ref={trackRef}
          className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto pb-3 scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          {reviews.map((review, idx) => (
            <article
              key={review._id || `${review.customerName}-${idx}`}
              className="w-[85%] sm:w-[340px] lg:w-[360px] shrink-0 sf-v2-card-product p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div
                    role="img"
                    className="flex items-center gap-0.5 text-amber-500"
                    aria-label={`${review.rating || 5} out of 5 stars`}
                  >
                    {Array.from({ length: review.rating || 5 }, (_, sIdx) => (
                      <Star key={sIdx} className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                    ))}
                  </div>
                  <Quote className="w-4 h-4 text-[var(--sf-v2-rose-600)]" aria-hidden="true" />
                </div>

                <p className="text-xs sm:text-[13.5px] text-[var(--sf-v2-text)] leading-relaxed">
                  &ldquo;{review.comment}&rdquo;
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--sf-v2-border)] flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[var(--sf-v2-brand-950)] truncate">
                    {review.customerName}
                  </p>
                  {review.location && (
                    <p className="text-[11px] text-[var(--sf-v2-text-muted)] inline-flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-[var(--sf-v2-brand-700)]" aria-hidden="true" />
                      <span>{review.location}</span>
                    </p>
                  )}
                </div>
                {review.productName && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--sf-v2-brand-100)] text-[var(--sf-v2-brand-900)] text-[10px] font-semibold max-w-[140px] truncate shrink-0">
                    {review.productName}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
