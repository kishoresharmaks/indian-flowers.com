import { getImageProps } from 'next/image';
import { sanitizeImageUrl } from './imageUrl';

export const HERO_FALLBACK_IMAGE = '/images/banners/b1.webp';
export const HERO_MOBILE_SIZES = '(max-width: 639px) calc(100vw - 32px), 750px';
export const HERO_DESKTOP_SIZES =
  '(min-width: 1536px) 1416px, (min-width: 1280px) 1336px, (min-width: 1024px) calc(100vw - 64px), calc(100vw - 48px)';

export interface HeroSlideSource {
  title?: string;
  image?: string;
  mobileImage?: string;
  bgImage?: string;
}

/**
 * Resolves synchronized responsive Next.js image props for both <HeroSection>
 * and <link rel="preload"> in app/page.tsx so mobile and desktop viewports
 * receive optimally sized WebP/AVIF variants without double downloads.
 */
export function getHeroPictureProps(
  slide: HeroSlideSource | undefined,
  options: { isFirstSlide: boolean; slideIndex?: number }
) {
  const desktopRaw = sanitizeImageUrl(slide?.image || slide?.bgImage) || HERO_FALLBACK_IMAGE;
  const mobileRaw = sanitizeImageUrl(slide?.mobileImage) || desktopRaw;
  const hasSeparateMobile = Boolean(slide?.mobileImage && mobileRaw !== desktopRaw);

  const desktopWidth = 1920;
  const desktopHeight = desktopRaw.includes('b1.') ? 800 : 650;
  const mobileWidth = hasSeparateMobile ? 750 : desktopWidth;
  const mobileHeight = hasSeparateMobile ? 850 : desktopHeight;

  const alt =
    slide?.title?.trim() ||
    `Fresh Indian Wedding Garlands and Pooja Flowers - Slide ${(options.slideIndex ?? 0) + 1}`;

  const {
    props: { srcSet: mobileSrcSet },
  } = getImageProps({
    src: mobileRaw,
    alt,
    width: mobileWidth,
    height: mobileHeight,
    sizes: HERO_MOBILE_SIZES,
    quality: 72,
    priority: options.isFirstSlide,
  });

  const {
    props: { srcSet: desktopSrcSet, ...desktopImgProps },
  } = getImageProps({
    src: desktopRaw,
    alt,
    width: desktopWidth,
    height: desktopHeight,
    sizes: HERO_DESKTOP_SIZES,
    quality: 72,
    priority: options.isFirstSlide,
  });

  return {
    alt,
    mobileSrcSet: mobileSrcSet || mobileRaw,
    mobileWidth,
    mobileHeight,
    desktopSrcSet: desktopSrcSet || desktopRaw,
    desktopImgProps,
    desktopWidth,
    desktopHeight,
  };
}
