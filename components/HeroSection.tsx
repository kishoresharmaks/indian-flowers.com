'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getHeroPictureProps,
  HERO_DESKTOP_SIZES,
  HERO_MOBILE_SIZES,
} from '@/lib/heroImage';

export interface HeroSlide {
  _id?: string;
  id?: number | string;
  eyebrow?: string;
  title?: string;
  description?: string;
  ctaText?: string;
  image?: string;
  mobileImage?: string;
  bgImage?: string;
  badgeText?: string;
  link?: string;
}

interface HeroSectionProps {
  slides?: HeroSlide[];
  loading?: boolean;
  onShopClick: () => void;
  onExploreGarlandsClick?: () => void;
}

const DEFAULT_SLIDES: HeroSlide[] = [
  {
    image: '/images/banners/b1.webp',
    mobileImage: '/images/banners/b1.webp',
    title: 'Indian Wedding Garlands & Fresh Pooja Flowers',
    link: '#products-section',
  },
];

export default function HeroSection({
  slides = [],
  loading = false,
  onShopClick,
}: HeroSectionProps) {
  // Use slides from props if available and non-empty, otherwise fallback to defaults
  const activeSlides = slides && slides.length > 0 ? slides : DEFAULT_SLIDES;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  // Defer mounting offscreen slides until after initial LCP paint or user interaction
  // so slide 2+ never compete with the primary hero LCP download on slow mobile networks.
  const [mountExtraSlides, setMountExtraSlides] = useState(false);

  // Mobile touch swipe gestures
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchEndX, setTouchEndX] = useState<number | null>(null);
  const minSwipeDistance = 50;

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

  // Auto-advance every 6 seconds (pauses on desktop hover)
  useEffect(() => {
    if (activeSlides.length <= 1 || isHovered) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev === activeSlides.length - 1 ? 0 : prev + 1));
    }, 6000);
    return () => clearInterval(timer);
  }, [activeSlides.length, isHovered]);

  // Touch handlers
  const onTouchStart = (e: React.TouchEvent) => {
    if (!mountExtraSlides) setMountExtraSlides(true);
    setTouchEndX(null);
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStartX || !touchEndX) return;
    const distance = touchStartX - touchEndX;
    if (distance > minSwipeDistance) {
      nextSlide();
    } else if (distance < -minSwipeDistance) {
      prevSlide();
    }
  };

  const handleSlideClick = (slide: HeroSlide) => {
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

  // Determine whether any active slide has a dedicated vertical mobile banner
  const hasMobileBanner = activeSlides.some((s) => Boolean(s.mobileImage));

  // Dynamic aspect ratio: match portrait 750:850 on mobile (if mobile banner exists) and exact 1920:650 on desktop
  const sliderAspectClass = hasMobileBanner
    ? 'aspect-[750/850] sm:aspect-[1920/650] max-h-[540px] sm:max-h-[480px]'
    : 'aspect-[16/9] sm:aspect-[1920/650] max-h-[340px] sm:max-h-[480px]';

  // Always render activeSlides directly to guarantee immediate LCP image discovery and 0ms load delay

  return (
    <section className="w-full bg-[#FAF6F0] py-1.5 sm:py-2 md:py-3">
      {/* Contained within responsive site max-width exactly matching reference mockup */}
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Frame with High-End Rounded Corners & Border */}
        <div
          className="relative w-full rounded-2xl sm:rounded-3xl lg:rounded-[26px] overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.06)] border border-stone-200/80 bg-stone-100 select-none group"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {/* Horizontal Slider Track */}
          <div
            className="flex w-full transition-transform duration-700 ease-in-out"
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
                          const picture = target.parentElement;
                          if (picture) {
                            picture.querySelectorAll('source').forEach((s) => s.removeAttribute('srcset'));
                          }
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

          {/* Left Circular Navigation Arrow matching reference mockup */}
          {activeSlides.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prevSlide();
              }}
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.12)] hover:shadow-lg flex items-center justify-center text-stone-800 hover:text-black hover:scale-105 active:scale-95 transition-all cursor-pointer border border-stone-100"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 text-stone-800 stroke-[2.2]" />
            </button>
          )}

          {/* Right Circular Navigation Arrow matching reference mockup */}
          {activeSlides.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                nextSlide();
              }}
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.12)] hover:shadow-lg flex items-center justify-center text-stone-800 hover:text-black hover:scale-105 active:scale-95 transition-all cursor-pointer border border-stone-100"
              aria-label="Next slide"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 text-stone-800 stroke-[2.2]" />
            </button>
          )}

          {/* Floating White Pill Indicator with Elongated Active Bar matching reference mockup */}
          {activeSlides.length > 1 && (
            <div className="absolute bottom-3 sm:bottom-4 md:bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-[0_4px_12px_rgba(0,0,0,0.1)] border border-stone-100">
              {activeSlides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMountExtraSlides(true);
                    setCurrentSlide(idx);
                  }}
                  className="p-1.5 -m-1 flex items-center justify-center min-w-[28px] min-h-[28px] cursor-pointer"
                  aria-label={`Go to slide ${idx + 1}`}
                >
                  <span
                    className={`transition-all duration-300 rounded-full block ${
                      currentSlide === idx
                        ? 'w-6 h-2 bg-[#0B3B24]'
                        : 'w-2 h-2 bg-stone-300 hover:bg-stone-400'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
