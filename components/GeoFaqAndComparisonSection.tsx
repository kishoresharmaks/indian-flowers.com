import Link from 'next/link';
import {
  DELIVERY_COMPARISON_ROWS,
  GARLAND_SIZE_GUIDE_ROWS,
  GeoFaqItem,
  getGeoFaqsForContext,
} from '@/lib/geoContent';

interface GeoFaqAndComparisonSectionProps {
  variant?: 'home' | 'category' | 'shop';
  categorySlug?: string;
  categoryName?: string;
  faqs?: GeoFaqItem[];
  contactPhone?: string;
}

export default function GeoFaqAndComparisonSection({
  variant = 'home',
  categorySlug,
  categoryName,
  faqs,
  contactPhone = '+1 (909) 379-3678',
}: GeoFaqAndComparisonSectionProps) {
  const resolvedFaqs =
    faqs && faqs.length > 0
      ? faqs
      : getGeoFaqsForContext({ categorySlug, categoryName });

  const headingLabel = categoryName
    ? `${categoryName} — Sizing, Cold-Chain Shipping & FAQs`
    : 'Fresh Flower Delivery, Garland Sizing & Pickup Guide';

  const sectionBgClass =
    variant === 'home'
      ? 'bg-[#FAF6F0] border-t border-stone-200/70 py-12 sm:py-16'
      : 'bg-[#FAF6F0] border-t border-stone-200/80 py-10 sm:py-14 mt-10 sm:mt-14';

  return (
    <section
      aria-labelledby="geo-guide-heading"
      className={sectionBgClass}
    >
      <div className="w-full max-w-7xl xl:max-w-[1400px] 2xl:max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        {/* Intro */}
        <div className="max-w-3xl">
          <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.14em] text-[#A83D5A] block">
            USA Cold-Chain Specifications &amp; Buyer Guide
          </span>
          <h2
            id="geo-guide-heading"
            className="text-[24px] sm:text-[30px] lg:text-[34px] font-bold tracking-[-0.03em] text-[#0B3B24] mt-1.5 leading-[1.2]"
          >
            {headingLabel}
          </h2>
          <p className="text-sm sm:text-base text-[#525B66] mt-2 leading-relaxed">
            Every fresh Indian flower string, Jai Mala wedding garland, and sacred pooja leaf order is shipped in insulated thermal boxes with ice gel packs from our Fontana, California HQ and Midwest branch, with 7–10 days advance cooling prep. Need help timing a Muhurtham? Call{' '}
            <a
              href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
              className="font-semibold text-[#134633] underline decoration-[#2F6B4F]/40 hover:decoration-[#134633]"
            >
              {contactPhone}
            </a>
            .
          </p>
        </div>

        {/* Comparison Tables Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 lg:gap-8">
          {/* Table 1: Garland Length & Sizing Guide */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
            <div className="px-5 py-4 bg-[#F4F8F4] border-b border-[#E5E7EB]">
              <h3 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#134633]">
                Indian Wedding &amp; Temple Garland Length Comparison (USD)
              </h3>
              <p className="text-xs text-[#525B66] mt-0.5">
                Compare standard US drape lengths for bride/groom Jai Malas, temple deities, and doorway ceremonies.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-stone-50/70 text-[#111827]">
                    <th scope="col" className="py-3 px-4 font-semibold whitespace-nowrap">
                      Length
                    </th>
                    <th scope="col" className="py-3 px-4 font-semibold">
                      Best For
                    </th>
                    <th scope="col" className="py-3 px-4 font-semibold">
                      Recommended Fit
                    </th>
                    <th scope="col" className="py-3 px-4 font-semibold whitespace-nowrap">
                      Price Range
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[#111827]">
                  {GARLAND_SIZE_GUIDE_ROWS.map((row) => (
                    <tr key={row.lengthLabel} className="hover:bg-[#FAF6F0]/60 transition-colors">
                      <th scope="row" className="py-3 px-4 font-semibold text-[#0B3B24] whitespace-nowrap align-top">
                        {row.lengthLabel}
                      </th>
                      <td className="py-3 px-4 text-[#6B7280] align-top leading-snug">
                        {row.bestFor}
                      </td>
                      <td className="py-3 px-4 text-[#6B7280] align-top leading-snug">
                        {row.recommendedHeightOrIdol}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#134633] tabular-nums whitespace-nowrap align-top">
                        {row.typicalUsdRange}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table 2: Cold-Chain Shipping vs Local Hub Pickup */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
            <div className="px-5 py-4 bg-[#F4F8F4] border-b border-[#E5E7EB]">
              <h3 className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#134633]">
                Cold-Chain Delivery vs. Regional Hub Local Pickup
              </h3>
              <p className="text-xs text-[#525B66] mt-0.5">
                How advance harvest reservation, thermal insulation, and city pickup hubs keep flowers farm-fresh across the US.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-stone-50/70 text-[#111827]">
                    <th scope="col" className="py-3 px-4 font-semibold">
                      Fulfillment Option
                    </th>
                    <th scope="col" className="py-3 px-4 font-semibold">
                      Coverage / Cities
                    </th>
                    <th scope="col" className="py-3 px-4 font-semibold">
                      Cooling &amp; Transit
                    </th>
                    <th scope="col" className="py-3 px-4 font-semibold">
                      Packaging &amp; Cost
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[#111827]">
                  {DELIVERY_COMPARISON_ROWS.map((row) => (
                    <tr key={row.method} className="hover:bg-[#FAF6F0]/60 transition-colors">
                      <th scope="row" className="py-3.5 px-4 font-semibold text-[#0B3B24] align-top">
                        {row.method}
                      </th>
                      <td className="py-3.5 px-4 text-[#6B7280] align-top leading-snug">
                        {row.coverage}
                      </td>
                      <td className="py-3.5 px-4 text-[#6B7280] align-top leading-snug">
                        {row.advanceBookingWindow}. {row.transitAndHandling}
                      </td>
                      <td className="py-3.5 px-4 text-[#134633] font-medium align-top leading-snug">
                        {row.packagingAndCost}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Answer-First Visible FAQs */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h3 className="text-[20px] sm:text-[24px] font-bold tracking-[-0.03em] text-[#0B3B24]">
                Frequently Asked Questions
              </h3>
              <p className="text-xs sm:text-sm text-[#525B66] mt-0.5">
                Direct answers on cooling windows, US pickup locations, freshness storage, and ceremony sizing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#134633]">
              <Link href="/policy/shipping-policy" className="hover:underline">
                Shipping Policy &rarr;
              </Link>
              <Link href="/policy/refund-policy" className="hover:underline">
                Refund Policy &rarr;
              </Link>
              <Link href="/shop" className="hover:underline">
                Browse Full Catalog &rarr;
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {resolvedFaqs.map((faq) => (
              <article
                key={faq.question}
                className="bg-white rounded-2xl border border-[#E5E7EB] p-5 shadow-2xs space-y-2"
              >
                <h3 className="text-sm sm:text-base font-semibold tracking-[-0.015em] text-[#134633] leading-snug">
                  {faq.question}
                </h3>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
