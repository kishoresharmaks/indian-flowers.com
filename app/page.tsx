import CustomerStoreClient from '@/components/home/CustomerStoreClient';
import JsonLd from '@/components/JsonLd';
import { getStorefrontHomeData } from '@/lib/storefrontData';
import {
  getHeroPictureProps,
  HERO_DESKTOP_SIZES,
  HERO_MOBILE_SIZES,
} from '@/lib/heroImage';
import { getSiteUrl } from '@/lib/siteUrl';
import {
  buildFaqPageJsonLd,
  buildOrganizationAggregateRatingJsonLd,
  DEFAULT_STORE_FAQS,
} from '@/lib/geoContent';

export const revalidate = 3600;

export default async function CustomerStorePage() {
  const { banners, categories, products, reviews, settings } = await getStorefrontHomeData();
  const siteUrl = getSiteUrl();
  const faqJsonLd = buildFaqPageJsonLd(DEFAULT_STORE_FAQS, siteUrl);
  const orgAggregateRatingJsonLd = buildOrganizationAggregateRatingJsonLd(siteUrl, reviews);

  const { mobileSrcSet, desktopSrcSet } = getHeroPictureProps(banners[0], {
    isFirstSlide: true,
    slideIndex: 0,
  });

  return (
    <>
      <JsonLd data={faqJsonLd} />
      {orgAggregateRatingJsonLd && <JsonLd data={orgAggregateRatingJsonLd} />}
      {/* Media-scoped responsive preload for LCP Hero Banner matching <HeroSection> picture sources */}
      {mobileSrcSet && (
        <link
          rel="preload"
          as="image"
          imageSrcSet={mobileSrcSet}
          imageSizes={HERO_MOBILE_SIZES}
          // @ts-ignore
          fetchpriority="high"
          media="(max-width: 639px)"
        />
      )}
      {desktopSrcSet && (
        <link
          rel="preload"
          as="image"
          imageSrcSet={desktopSrcSet}
          imageSizes={HERO_DESKTOP_SIZES}
          // @ts-ignore
          fetchpriority="high"
          media="(min-width: 640px)"
        />
      )}
      <CustomerStoreClient
        initialBanners={banners}
        initialCategories={categories}
        initialProducts={products}
        initialReviews={reviews}
        initialSettings={settings}
      />
    </>
  );
}
