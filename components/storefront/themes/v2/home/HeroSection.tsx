'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Leaf, ShieldCheck } from 'lucide-react';
import {
  getHeroPictureProps,
  HERO_DESKTOP_SIZES,
  HERO_MOBILE_SIZES,
} from '@/lib/heroImage';
import Button from '../ui/Button';
import type { StorefrontBanner } from '../../../shared/contracts/storefront';

export interface V2HeroSectionProps {
  slides?: StorefrontBanner[];
  loading?: boolean;
  onShopClick: () => void;
}

const DEFAULT_SLIDES: StorefrontBanner[] = [
  {
    image: '/images/banners/b1.webp',
    mobileImage: '/images/banners/b1.webp',
    title: 'Indian Wedding Garlands & Fresh Pooja Flowers',
    link: '#products-section',
  },
];

export default function HeroSection({
  slides = [],
  onShopClick,
}: V2HeroSectionProps) {
  const activeSlides = slides && slides.length > 0 ? slides : DEFAULT_SLIDES;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [mountExtraSlides, setMountExtraSlides] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);

  useEffect(() => {
    if (activeSlides.length <= 1 || mountExtraSlides) return;
    const timer = setTimeout(() => setMountExtraSlides(true), 2200);
    return () => clearTimeout(timer);
  }, [activeSlides.length, mountExtraSlides]);

  const prevSlide = useCallback(() => {
    if (activeSlides.length <= 1) return;
    setMountExtraSlides(true);
    setCurrentSlide((prev) => (prev === 0 ? activeSlides.length - 1 : prev - 1));
  }, [activeSlides.length]);

  const nextSlide = useCallback(() => {
    if (activeSlides.length <= 1) return;
    setMountExtraSlides(true);
    setCurrentSlide((prev) => (prev === activeSlides.length - 1 ? 0 : prev + 1));
  }, [activeSlides.length]);

  useEffect(() => {
    if (activeSlides.length <= 1 || isHovered) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev === activeSlides.length - 1 ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [activeSlides.length, isHovered]);

  const handleSlideClick = (slide: StorefrontBanner) => {
    if (slide.link && slide.link.startsWith('#')) {
      const el = document.querySelector(slide.link);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    } else if (slide.link) {
      window.location.href = slide.link;
      return;
    }
    onShopClick();
  };

  const currentSlideData = activeSlides[currentSlide] || activeSlides[0];
  const hasMobileBanner = Boolean(currentSlideData?.mobileImage);
  const sliderAspectClass = hasMobileBanner
    ? 'aspect-[750/850] sm:aspect-[1920/650] max-h-[440px] sm:max-h-[480px]'
    : 'aspect-[16/9] sm:aspect-[1920/650] max-h-[340px] sm:max-h-[480px]';

  return (
    <section className="w-full bg-[var(--sf-v2-ivory)] pt-3 sm:pt-6 pb-6 sm:pb-8 border-b border-[var(--sf-v2-border-warm)]">
      <div className="sf-v2-container space-y-3.5 sm:space-y-6">
        {/* Editorial Banner Frame (Matched to app/page.tsx LCP Preload) */}
        <div
          className="relative w-full rounded-[var(--sf-v2-radius-lg)] overflow-hidden border border-[var(--sf-v2-border-warm)] bg-[var(--sf-v2-ivory-soft)] select-none group"
          style={{ boxShadow: 'var(--sf-v2-shadow-floating)' }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onTouchStart={(e) => {
            if (!mountExtraSlides) setMountExtraSlides(true);
            setTouchEndX(null);
            setTouchStartX(e.targetTouches[0].clientX);
          }}
          onTouchMove={(e) => setTouchEndX(e.targetTouches[0].clientX)}
          onTouchEnd={() => {
            if (touchStartX === null || touchEndX === null) return;
            const distance = touchStartX - touchEndX;
            if (distance > 50) nextSlide();
            else if (distance < -50) prevSlide();
          }}
        >
          <div
            className="flex w-full transition-transform duration-700 ease-out"
            style={{ transform: `translateX(-${currentSlide * 100}%)` }}
          >
            {(mountExtraSlides ? activeSlides : activeSlides.slice(0, 1)).map((slide, idx) => {
              const {
                alt: normalizedAlt,
                mobileSrcSet,
                mobileWidth,
                mobileHeight,
                desktopSrcSet,
                desktopImgProps,
              } = getHeroPictureProps(slide, {
                isFirstSlide: idx === 0,
                slideIndex: idx,
              });

              return (
                <div
                  key={slide._id || slide.id || idx}
                  className={`w-full shrink-0 relative cursor-pointer ${sliderAspectClass}`}
                  onClick={() => handleSlideClick(slide)}
                >
                  <picture className="w-full h-full block">
                    {mobileSrcSet && (
                      <source
                        media="(max-width: 639px)"
                        srcSet={mobileSrcSet}
                        sizes={HERO_MOBILE_SIZES}
                        width={mobileWidth}
                        height={mobileHeight}
                      />
                    )}
                    <source
                      media="(min-width: 640px)"
                      srcSet={desktopSrcSet}
                      sizes={HERO_DESKTOP_SIZES}
                      width={desktopImgProps.width}
                      height={desktopImgProps.height}
                    />
                    <img
                      {...desktopImgProps}
                      alt={normalizedAlt}
                      className="w-full h-full object-cover object-center select-none pointer-events-none"
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding={idx === 0 ? 'sync' : 'async'}
                      // @ts-ignore
                      fetchpriority={idx === 0 ? 'high' : undefined}
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (!target.src.includes('b1.webp') && !target.src.includes('b1.jpg')) {
                          target.parentElement
                            ?.querySelectorAll('source')
                            .forEach((s) => s.removeAttribute('srcset'));
                          target.removeAttribute('srcset');
                          target.src = '/images/banners/b1.webp';
                        }
                      }}
                    />
                  </picture>
                </div>
              );
            })}
          </div>

          {activeSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prevSlide();
                }}
                aria-label="Previous hero banner"
                className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[var(--sf-v2-brand-950)] border border-[var(--sf-v2-border-warm)] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  nextSlide();
                }}
                aria-label="Next hero banner"
                className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[var(--sf-v2-brand-950)] border border-[var(--sf-v2-border-warm)] items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {activeSlides.length > 1 && (
          <div className="flex items-center justify-center gap-1 -mt-1">
            {activeSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setMountExtraSlides(true);
                  setCurrentSlide(idx);
                }}
                aria-label={`View banner ${idx + 1}`}
                aria-current={idx === currentSlide ? 'true' : undefined}
                className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--sf-v2-brand-700)]"
              >
                <span
                  aria-hidden="true"
                  className={`block h-2 rounded-full transition-all ${
                    idx === currentSlide
                      ? 'w-6 bg-[var(--sf-v2-brand-900)]'
                      : 'w-2 bg-[var(--sf-v2-brand-900)]/30 hover:bg-[var(--sf-v2-brand-900)]/55'
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        {/* Editorial Headline & Primary Actions */}
        <div className="max-w-4xl mx-auto text-center space-y-3 sm:space-y-4 pt-0.5">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 rounded-full bg-[var(--sf-v2-surface)] border border-[var(--sf-v2-border-warm)] text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.07em] sm:tracking-[0.12em] text-[var(--sf-v2-rose-700)] whitespace-nowrap">
            <Leaf className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--sf-v2-brand-700)] shrink-0" aria-hidden="true" />
            <span>Handcrafted Florals &bull; Delivered Across the USA</span>
          </div>

          <h1 className="sf-v2-display">
            Fresh Indian Flowers, Handcrafted Garlands &amp; Pooja Essentials Across the USA
          </h1>

          <p className="text-sm sm:text-base text-[var(--sf-v2-text-muted)] max-w-2xl mx-auto leading-relaxed">
            Fresh Madurai jasmine strings, bespoke Jai Mala wedding garlands, temple garlands, and auspicious pooja leaves shipped nationwide via cold-chain air cargo.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Button
              variant="deep"
              size="md"
              onClick={onShopClick}
              className="!rounded-full"
            >
              <span>Browse Collections</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="md"
              href="/#custom-orders-section"
              className="!rounded-full"
            >
              <ShieldCheck className="w-4 h-4 text-[var(--sf-v2-brand-700)]" aria-hidden="true" />
              <span>Custom Wedding Inquiry</span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
