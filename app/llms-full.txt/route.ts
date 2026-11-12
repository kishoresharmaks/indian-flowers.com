import connectToDatabase from '@/lib/db';
import Product from '@/models/Product';
import { getSiteUrl } from '@/lib/siteUrl';
import { formatCurrency } from '@/lib/currency';
import { getStorefrontCategories, getStorefrontReviews } from '@/lib/storefrontData';
import {
  DEFAULT_STORE_FAQS,
  DELIVERY_COMPARISON_ROWS,
  GARLAND_SIZE_GUIDE_ROWS,
  PICKUP_HUB_CITIES,
} from '@/lib/geoContent';

export const revalidate = 3600;

export async function GET() {
  const siteUrl = getSiteUrl();

  let categories: Array<{ name: string; slug: string; count?: number }> = [];
  let featuredProducts: Array<{
    name: string;
    slug: string;
    category?: string;
    price?: number;
    shortDescription?: string;
  }> = [];
  let reviewCount = 0;
  let avgRating = '5.0';

  try {
    await connectToDatabase();
    const [{ mainCategories }, products, reviews] = await Promise.all([
      getStorefrontCategories(),
      Product.find({
        isActive: { $ne: false },
        isSeoLanding: { $ne: true },
        hideFromHome: { $ne: true },
        price: { $gt: 0 },
      })
        .select('name slug category price shortDescription')
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      getStorefrontReviews(),
    ]);

    categories = mainCategories || [];
    featuredProducts = JSON.parse(JSON.stringify(products || []));

    const ratings = (reviews || [])
      .map((r) => Number(r?.rating))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);
    if (ratings.length > 0) {
      reviewCount = ratings.length;
      avgRating = (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1);
    }
  } catch (err) {
    console.warn('Could not build full dynamic llms-full.txt sections:', err);
  }

  const lines: string[] = [
    '# Indian-Flowers.com — Complete Storefront & Cold-Chain Floral Reference',
    '',
    '> Comprehensive machine-readable guide to Indian-Flowers.com (The Indian Flowers USA): fresh Madurai jasmine strings, handcrafted Jai Mala / Varmala wedding garlands, temple garlands, sacred pooja leaves, USD pricing ranges, sizing specs, US pickup hubs, and 10-day cooling logistics.',
    '',
    '## Business Identity & Locations (USA)',
    '',
    '- Brand Names: Indian-Flowers.com, The Indian Flowers, Indian Flowers USA',
    '- Headquarters: 14922 Bobcat Lane, Fontana, CA 92336, USA',
    '- Midwest Branch: 6893 Alverno Ln, Inver Grove Heights, MN 55077, USA',
    `- Regional Pickup Hubs: ${PICKUP_HUB_CITIES.join('; ')}`,
    '- Phone: +1-909-379-3678',
    '- Email: indianflowersorder@gmail.com',
    '- Operating Hours: Monday – Sunday, 7:00 AM – 8:00 PM PST',
    '- Currency: All prices, shipping rates, and receipts are in US Dollars (USD, $)',
    ...(reviewCount > 0 ? [`- Customer Review Summary: ${avgRating}/5.0 average across ${reviewCount} featured storefront reviews`] : []),
    '',
    '## Indian Wedding & Temple Garland Size Guide',
    '',
    '| Length | Best For | Recommended Couple Height / Idol Size | Typical USD Price |',
    '| :--- | :--- | :--- | :--- |',
    ...GARLAND_SIZE_GUIDE_ROWS.map(
      (r) => `| ${r.lengthLabel} | ${r.bestFor} | ${r.recommendedHeightOrIdol} | ${r.typicalUsdRange} |`
    ),
    '',
    '## Cold-Chain Overnight Delivery vs. Local Hub Pickup',
    '',
    '| Fulfillment Method | Coverage / Cities | Advance Lead Time & Transit | Packaging & Cost |',
    '| :--- | :--- | :--- | :--- |',
    ...DELIVERY_COMPARISON_ROWS.map(
      (r) =>
        `| ${r.method} | ${r.coverage} | ${r.advanceBookingWindow}; ${r.transitAndHandling} | ${r.packagingAndCost} |`
    ),
    '',
    '## Storefront Categories',
    '',
    ...(categories.length > 0
      ? categories.map(
          (cat) =>
            `- [${cat.name}](${siteUrl}/product-category/${cat.slug}): ${typeof cat.count === 'number' && cat.count > 0 ? `${cat.count} products` : 'Fresh floral & ceremonial collection'}`
        )
      : [
          `- [Wedding Garlands](${siteUrl}/product-category/wedding-garlands): Fresh Jai Mala and Varmala couple garlands.`,
          `- [Veni Jadai](${siteUrl}/product-category/veni-jadai): Fresh floral bridal and dance hairpieces.`,
          `- [Strings & Leaves](${siteUrl}/product-category/strings-and-leaves): Jasmine strings, loose blooms, mango & betel leaves.`,
        ]),
    '',
    '## Frequently Asked Questions (Q&A)',
    '',
    ...DEFAULT_STORE_FAQS.flatMap((faq) => [
      `### ${faq.question}`,
      '',
      faq.answer,
      '',
    ]),
  ];

  if (featuredProducts.length > 0) {
    lines.push('## Featured Catalog Sample (USD)', '');
    featuredProducts.forEach((p) => {
      const url = `${siteUrl}/product/${p.slug}`;
      const priceStr = p.price && p.price > 0 ? formatCurrency(p.price) : 'Custom Quote';
      const note = p.category ? ` (${p.category})` : '';
      lines.push(`- [${p.name}](${url}): ${priceStr} USD${note}`);
    });
    lines.push('');
  }

  lines.push(
    '## Essential URLs & Policies',
    '',
    `- [Homepage](${siteUrl}/)`,
    `- [Full Shop Catalog](${siteUrl}/shop)`,
    `- [About Us](${siteUrl}/about)`,
    `- [Contact Us](${siteUrl}/contact)`,
    `- [Floral & Heritage Blog](${siteUrl}/blog)`,
    `- [Shipping Policy](${siteUrl}/policy/shipping-policy)`,
    `- [Refund & Cancellation Policy](${siteUrl}/policy/refund-policy)`,
    `- [Privacy Policy](${siteUrl}/policy/privacy-policy)`,
    `- [Terms & Conditions](${siteUrl}/policy/terms-and-conditions)`,
    `- [Summary llms.txt](${siteUrl}/llms.txt)`,
    `- [XML Sitemap](${siteUrl}/sitemap.xml)`,
    ''
  );

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
