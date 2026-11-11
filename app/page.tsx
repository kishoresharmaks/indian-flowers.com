import CustomerStoreClient from '@/components/home/CustomerStoreClient';
import { getStorefrontHomeData } from '@/lib/storefrontData';

export const revalidate = 60;

export default async function CustomerStorePage() {
  const { banners, categories, products, reviews, settings } = await getStorefrontHomeData();

  const firstSlide = banners[0];
  const desktopImageUrl = firstSlide?.image || firstSlide?.bgImage || '/images/banners/b1.webp';
  const mobileImageUrl = firstSlide?.mobileImage || desktopImageUrl;

  return (
    <>
      {/* Media-scoped preload for LCP Hero Banner to eliminate discovery delay without duplicate asset downloads */}
      {mobileImageUrl && (
        <link
          rel="preload"
          as="image"
          href={mobileImageUrl}
          // @ts-ignore
          fetchpriority="high"
          media="(max-width: 639px)"
        />
      )}
      {desktopImageUrl && (
        <link
          rel="preload"
          as="image"
          href={desktopImageUrl}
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
