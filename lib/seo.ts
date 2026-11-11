import type { Metadata } from 'next';

export const SITE_BRAND = 'Indian-Flowers.com';
export const SITE_ALTERNATE_NAMES = ['The Indian Flowers', 'Indian Flowers USA'] as const;

export const DEFAULT_OG_IMAGE = {
  url: '/images/og/indian-flowers-og-1200x630.jpg',
  width: 1200,
  height: 630,
  alt: 'Indian-Flowers.com — Fresh Flowers, Garlands & Pooja Essentials Delivered in the USA',
} as const;

export const MAX_TITLE_SEGMENT_LENGTH = 39; // 39 + " | Indian-Flowers.com" (21) === 60 chars

const TRAILING_BRAND_PATTERN =
  /(?:\s*[|\-–—]\s*(?:the\s+)?indian[\s-]?flowers(?:\.com)?(?:\s+usa)?)+$/gi;

/**
 * Strips duplicate trailing brand suffixes and clamps child title segments
 * to <= 39 chars so Next.js "%s | Indian-Flowers.com" stays <= 60 chars.
 */
export function normalizeTitleSegment(
  rawTitle: string,
  maxLength: number = MAX_TITLE_SEGMENT_LENGTH
): string {
  const cleaned = (rawTitle || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(TRAILING_BRAND_PATTERN, '')
    .trim();

  if (!cleaned) return 'Fresh Indian Flowers USA';
  if (cleaned.length <= maxLength) return cleaned;

  const sliced = cleaned.slice(0, maxLength).trimEnd();
  const lastSpace = sliced.lastIndexOf(' ');
  if (lastSpace >= Math.floor(maxLength * 0.55)) {
    return sliced.slice(0, lastSpace).replace(/[,:;|\-–—\s]+$/, '').trim();
  }
  return sliced.replace(/[,:;|\-–—\s]+$/, '').trim();
}

export function normalizeDescription(
  rawDescription: string | undefined | null,
  fallback: string,
  maxLength: number = 158
): string {
  const cleaned = (rawDescription || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const source = cleaned || fallback;
  if (source.length <= maxLength) return source;

  const sliced = source.slice(0, maxLength - 1).trimEnd();
  const lastSpace = sliced.lastIndexOf(' ');
  const truncated =
    lastSpace >= Math.floor(maxLength * 0.6)
      ? sliced.slice(0, lastSpace)
      : sliced;
  return `${truncated.replace(/[,:;.\-–—\s]+$/, '').trim()}…`;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export interface BuildMetadataOptions {
  title: string;
  description: string;
  canonical?: string;
  image?:
    | string
    | {
        url: string;
        width?: number;
        height?: number;
        alt?: string;
      }
    | null;
  noindex?: boolean;
  follow?: boolean;
  openGraphType?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
}

export function buildMetadata({
  title,
  description,
  canonical,
  image,
  noindex = false,
  follow,
  openGraphType = 'website',
  publishedTime,
  modifiedTime,
}: BuildMetadataOptions): Metadata {
  const segment = normalizeTitleSegment(title);
  const fullRenderedTitle = `${segment} | ${SITE_BRAND}`;
  const cleanDescription = normalizeDescription(
    description,
    'Shop farm-fresh jasmine, wedding garlands, mango leaves & temple pooja flowers delivered overnight across the United States.'
  );

  let ogImages: Array<{ url: string; width?: number; height?: number; alt?: string }> = [
    { ...DEFAULT_OG_IMAGE },
  ];
  let twitterImages: string[] = [DEFAULT_OG_IMAGE.url];

  if (typeof image === 'string' && image.trim()) {
    ogImages = [{ url: image.trim(), alt: fullRenderedTitle }];
    twitterImages = [image.trim()];
  } else if (image && typeof image === 'object' && image.url?.trim()) {
    ogImages = [
      {
        url: image.url.trim(),
        ...(image.width ? { width: image.width } : {}),
        ...(image.height ? { height: image.height } : {}),
        alt: image.alt || fullRenderedTitle,
      },
    ];
    twitterImages = [image.url.trim()];
  }

  const resolvedFollow = follow ?? !noindex;

  return {
    title: segment,
    description: cleanDescription,
    ...(canonical ? { alternates: { canonical } } : {}),
    ...(noindex
      ? {
          robots: {
            index: false,
            follow: resolvedFollow,
          },
        }
      : {}),
    openGraph: {
      title: fullRenderedTitle,
      description: cleanDescription,
      ...(canonical ? { url: canonical } : {}),
      siteName: SITE_BRAND,
      locale: 'en_US',
      type: openGraphType,
      ...(openGraphType === 'article' && publishedTime ? { publishedTime } : {}),
      ...(openGraphType === 'article' && modifiedTime ? { modifiedTime } : {}),
      images: ogImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullRenderedTitle,
      description: cleanDescription,
      images: twitterImages,
    },
  };
}
