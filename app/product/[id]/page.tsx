import { cache } from 'react';
import type { Metadata } from 'next';
import { redirect, notFound } from 'next/navigation';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db';
import Product from '@/models/Product';
import JsonLd from '@/components/JsonLd';
import ProductClientRedirect from './ProductClientRedirect';
import { formatCurrency } from '@/lib/currency';
import { getSiteUrl } from '@/lib/siteUrl';
import { stripHtmlTags } from '@/lib/htmlUtils';
import { buildMetadata, DEFAULT_OG_IMAGE, SITE_BRAND } from '@/lib/seo';
import { getPublicStorefrontSettings, getStorefrontCategories } from '@/lib/storefrontData';

interface Props {
  params: { id: string };
}

export const dynamic = 'force-dynamic';

const getCachedProductByParam = cache(async (rawId: string) => {
  await connectToDatabase();
  const cleanId = (rawId || '').trim();
  if (!cleanId) return null;

  let product: any = await Product.findOne({ slug: cleanId.toLowerCase() }).lean();

  if (!product && mongoose.isValidObjectId(cleanId)) {
    product = await Product.findById(cleanId).lean();
  }

  if (!product) {
    const escaped = cleanId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedSpaces = cleanId.replace(/-/g, ' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    product = await Product.findOne({
      $or: [
        { name: new RegExp(`^${escapedSpaces}$`, 'i') },
        { name: new RegExp(`^${escaped}$`, 'i') },
      ],
    }).lean();
  }

  return product;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  try {
    const cleanId = (params.id || '').trim();
    const product = await getCachedProductByParam(cleanId);

    if (!product || product.isActive === false) {
      return buildMetadata({
        title: 'Product Not Found',
        description: 'The requested Indian flower product is unavailable or moved.',
        noindex: true,
        follow: false,
      });
    }

    const isCustomOrder = !product.price || product.price <= 0 || !product.mrp || product.mrp <= 0;
    const priceText = !isCustomOrder && product.price ? formatCurrency(product.price) : 'Custom Quote on Request';
    const mrpText =
      !isCustomOrder && product.mrp && product.mrp > product.price
        ? ` (MRP: ${formatCurrency(product.mrp)})`
        : '';

    const description = isCustomOrder
      ? `Order fresh handcrafted ${product.name} online (Price on Request). Authentic fresh Indian flowers & handcrafted temple garlands delivered across USA.`
      : `Order fresh ${product.name} online for ${priceText}${mrpText}. Authentic fresh Indian flowers & handcrafted temple garlands delivered across USA.`;

    const productImageUrl = product.image
      ? product.image.startsWith('http')
        ? product.image
        : `${siteUrl}${product.image.startsWith('/') ? '' : '/'}${product.image}`
      : undefined;

    const canonicalSlug = product.slug || cleanId;

    return buildMetadata({
      title: product.name,
      description,
      canonical: `${siteUrl}/product/${canonicalSlug}`,
      image: productImageUrl
        ? { url: productImageUrl, alt: `${product.name} — ${priceText}` }
        : {
            ...DEFAULT_OG_IMAGE,
            url: `${siteUrl}${DEFAULT_OG_IMAGE.url}`,
            alt: `${product.name} — ${priceText}`,
          },
    });
  } catch (error) {
    return buildMetadata({
      title: 'Fresh Indian Flowers & Garlands',
      description: 'Shop authentic fresh Indian flowers, wedding garlands, jasmine strings, and pooja essentials delivered across the United States.',
    });
  }
}

export default async function ProductPage({ params }: Props) {
  const siteUrl = getSiteUrl();
  const fallbackImage = `${siteUrl}${DEFAULT_OG_IMAGE.url}`;
  let productJsonLd: any = null;
  let breadcrumbJsonLd: any = null;
  let serverProduct: any = null;
  let serverRelatedProducts: any[] = [];
  let storeCategories: any[] = [];
  let storeSettings: any = null;

  try {
    const [cleanIdCategories, loadedSettings] = await Promise.all([
      getStorefrontCategories(),
      getPublicStorefrontSettings(),
    ]);
    storeCategories = cleanIdCategories.mainCategories;
    storeSettings = loadedSettings;

    const cleanId = (params.id || '').trim();
    let product: any = await getCachedProductByParam(cleanId);

    if (product && product.isActive === false) {
      product = null;
    }

    if (!product) {
      notFound();
    }

    if (product) {
      // 301 Permanent Redirect if accessed by Mongo ObjectId or un-slugified ID and slug exists
      if (mongoose.isValidObjectId(cleanId) && product.slug && product.slug !== cleanId) {
        redirect(`/product/${product.slug}`);
      }

      serverProduct = JSON.parse(JSON.stringify(product));

      try {
        const relatedQuery: any = {
          _id: { $ne: product._id },
          isActive: { $ne: false },
          isSeoLanding: { $ne: true },
          hideFromHome: { $ne: true },
        };
        if (product.category) {
          relatedQuery.category = product.category;
        }
        let related = await Product.find(relatedQuery).limit(4).lean();
        if (related.length < 4) {
          const excludeIds = [product._id, ...related.map((r: any) => r._id)];
          const additional = await Product.find({
            _id: { $nin: excludeIds },
            isActive: { $ne: false },
            isSeoLanding: { $ne: true },
            hideFromHome: { $ne: true },
          })
            .limit(4 - related.length)
            .lean();
          related = [...related, ...additional];
        }
        serverRelatedProducts = JSON.parse(JSON.stringify(related));
      } catch (relErr) {
        console.warn('Could not query related products:', relErr);
      }

      const productImageUrl = product.image
        ? product.image.startsWith('http')
          ? product.image
          : `${siteUrl}${product.image.startsWith('/') ? '' : '/'}${product.image}`
        : fallbackImage;

      const canonicalProductUrl = `${siteUrl}/product/${product.slug || product._id}`;

      // Resolve Breadcrumb category URL against live categories/subcategories so legacy slugs (e.g. "future-products") never 404
      const rawCatSlug = (product.categorySlug || '').toString().toLowerCase().trim();
      const rawCatName = (product.category || '').toString().toLowerCase().trim();
      let matchedCategorySlug = '';
      for (const c of storeCategories || []) {
        const cSlug = (c?.slug || '').toLowerCase().trim();
        const cName = (c?.name || '').toLowerCase().trim();
        if (rawCatSlug && cSlug === rawCatSlug) {
          matchedCategorySlug = c.slug;
          break;
        }
        const subMatch = (c?.subcategories || []).find(
          (s: any) => rawCatSlug && (s?.slug || '').toLowerCase().trim() === rawCatSlug
        );
        if (subMatch) {
          matchedCategorySlug = subMatch.slug;
          break;
        }
        if (rawCatName && cName === rawCatName && c?.slug) {
          matchedCategorySlug = c.slug;
          break;
        }
      }
      const categoryUrl = matchedCategorySlug
        ? `${siteUrl}/product-category/${matchedCategorySlug}`
        : `${siteUrl}/shop`;

      const priceValidUntil = `${new Date().getFullYear()}-12-31`;
      const shippingDetails = {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: '48.00',
          currency: 'USD',
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'US',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 7,
            maxValue: 10,
            unitCode: 'd',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 2,
            unitCode: 'd',
          },
        },
      };
      const hasMerchantReturnPolicy = {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'US',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 2,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
        url: `${siteUrl}/policy/refund-policy`,
      };

      const validVariants = (Array.isArray(product.variants) ? product.variants : []).filter(
        (v: any) => Number(v?.price) > 0 && Number(v?.mrp) > 0
      );
      const hasBasePrice = Number(product.price) > 0 && Number(product.mrp) > 0;

      let offersSchema: any = undefined;
      if (validVariants.length >= 2) {
        const prices = validVariants.map((v: any) => Number(v.price));
        const anyInStock = validVariants.some(
          (v: any) => v.quantity === undefined || Number(v.quantity) > 0
        );
        offersSchema = {
          '@type': 'AggregateOffer',
          url: canonicalProductUrl,
          priceCurrency: 'USD',
          lowPrice: Math.min(...prices).toFixed(2),
          highPrice: Math.max(...prices).toFixed(2),
          offerCount: validVariants.length,
          availability: anyInStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          priceValidUntil,
          offers: validVariants.map((v: any) => ({
            '@type': 'Offer',
            name: v.name,
            url: canonicalProductUrl,
            priceCurrency: 'USD',
            price: Number(v.price).toFixed(2),
            priceValidUntil,
            itemCondition: 'https://schema.org/NewCondition',
            availability:
              v.quantity !== undefined && Number(v.quantity) <= 0
                ? 'https://schema.org/OutOfStock'
                : 'https://schema.org/InStock',
            seller: {
              '@type': 'Organization',
              name: SITE_BRAND,
            },
            shippingDetails,
            hasMerchantReturnPolicy,
          })),
        };
      } else if (validVariants.length === 1 || hasBasePrice) {
        const single = validVariants[0];
        const unitPrice = Number(single ? single.price : product.price);
        const stockQty = single ? single.quantity : product.quantity;
        const isOutOfStock = stockQty !== undefined && Number(stockQty) <= 0;

        offersSchema = {
          '@type': 'Offer',
          url: canonicalProductUrl,
          priceCurrency: 'USD',
          price: unitPrice.toFixed(2),
          priceValidUntil,
          itemCondition: 'https://schema.org/NewCondition',
          availability: isOutOfStock
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
          seller: {
            '@type': 'Organization',
            name: SITE_BRAND,
          },
          shippingDetails,
          hasMerchantReturnPolicy,
        };
      }

      const numericRating = Number(product.rating);
      const numericReviewsCount = Number(product.reviewsCount);
      const productAggregateRating =
        Number.isFinite(numericRating) &&
        numericRating > 0 &&
        Number.isFinite(numericReviewsCount) &&
        numericReviewsCount > 0
          ? {
              '@type': 'AggregateRating',
              ratingValue: numericRating.toFixed(1),
              reviewCount: Math.round(numericReviewsCount),
              bestRating: '5',
              worstRating: '1',
            }
          : undefined;

      productJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        image: [productImageUrl],
        description:
          stripHtmlTags(product.shortDescription || product.description) ||
          `Fresh handcrafted ${product.name} delivered across the United States.`,
        sku: String(product.wpId || product._id),
        mpn: String(product.wpId || product._id),
        brand: {
          '@type': 'Brand',
          name: SITE_BRAND,
        },
        category: product.category || 'Fresh Indian Flowers',
        ...(offersSchema ? { offers: offersSchema } : {}),
        ...(productAggregateRating ? { aggregateRating: productAggregateRating } : {}),
      };

      breadcrumbJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: siteUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: product.category || 'Catalog',
            item: categoryUrl,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: product.name,
            item: canonicalProductUrl,
          },
        ],
      };
    }
  } catch (err) {
    if ((err as any)?.digest?.includes('NEXT_NOT_FOUND') || (err as any)?.digest?.includes('NEXT_REDIRECT')) {
      throw err;
    }
    console.warn('Could not generate server schema for product:', err);
  }

  return (
    <>
      {productJsonLd && <JsonLd data={productJsonLd} />}
      {breadcrumbJsonLd && <JsonLd data={breadcrumbJsonLd} />}
      <ProductClientRedirect
        id={params.id}
        initialProduct={serverProduct}
        initialRelatedProducts={serverRelatedProducts}
        categories={storeCategories}
        storeSettings={storeSettings}
      />
    </>
  );
}
