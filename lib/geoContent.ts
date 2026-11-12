export interface GeoFaqItem {
  question: string;
  answer: string;
}

export interface GarlandSizeRow {
  lengthLabel: string;
  bestFor: string;
  recommendedHeightOrIdol: string;
  floralDensity: string;
  typicalUsdRange: string;
}

export interface DeliveryComparisonRow {
  method: string;
  coverage: string;
  advanceBookingWindow: string;
  transitAndHandling: string;
  packagingAndCost: string;
}

export const PICKUP_HUB_CITIES = [
  'Fontana, CA (HQ — 14922 Bobcat Lane)',
  'Inver Grove Heights, MN (Midwest Branch — 6893 Alverno Ln)',
  'Houston, TX',
  'Tampa, FL',
  'Sacramento, CA',
  'Livermore, CA',
  'Reminderville / Ohio Hub, OH',
] as const;

export const GARLAND_SIZE_GUIDE_ROWS: readonly GarlandSizeRow[] = [
  {
    lengthLabel: '2.5 ft (30 in)',
    bestFor: 'Slim Jai Mala / Varmala exchange & compact altar garlands',
    recommendedHeightOrIdol: 'Petite–medium frames (5\'0"–5\'6") or 1.5–2 ft home idols',
    floralDensity: 'Lightweight & comfortable for long wedding rituals',
    typicalUsdRange: '$80 – $140 USD',
  },
  {
    lengthLabel: '3.0 ft (36 in)',
    bestFor: 'Classic Indian wedding Varmala / Muhurtham couple garlands',
    recommendedHeightOrIdol: 'Average couple heights (5\'5"–5\'11")',
    floralDensity: 'Balanced drape falling cleanly at mid-torso',
    typicalUsdRange: '$100 – $220 USD',
  },
  {
    lengthLabel: '3.5 – 4.0 ft (42–48 in)',
    bestFor: 'Grand royal Jai Mala pairs, layered rose & jasmine showcases',
    recommendedHeightOrIdol: 'Taller couples (5\'10"+) or bold photography drape',
    floralDensity: 'Full dense weaves (4"–5" floral diameter)',
    typicalUsdRange: '$160 – $320 USD',
  },
  {
    lengthLabel: '5.0 – 8.0 ft (60–96 in)',
    bestFor: 'Temple murtis, Grihapravesam doorway Torans & Mandapam decor',
    recommendedHeightOrIdol: 'Temple deities, entrance frames, and mandap columns',
    floralDensity: 'Custom thickness (`4"` or `5"`) handcrafted to order',
    typicalUsdRange: '$200 – $480 USD',
  },
];

export const DELIVERY_COMPARISON_ROWS: readonly DeliveryComparisonRow[] = [
  {
    method: 'FedEx / UPS Cold-Chain Overnight',
    coverage: 'All 50 US states (residential, temple, or wedding venue)',
    advanceBookingWindow: '7–10 days prior (10-Day Cooling Window for custom import harvest)',
    transitAndHandling: '24–48 hr chilled air cargo timed for your selected event date',
    packagingAndCost: 'Insulated thermal box + food-grade ice gel packs; flat US cold-chain shipping',
  },
  {
    method: 'Regional Hub Local Pickup',
    coverage: 'Fontana CA (HQ), Inver Grove Heights MN, Houston TX, Tampa FL, Sacramento CA, Livermore CA, Ohio',
    advanceBookingWindow: '7–10 days advance reservation (call +1-909-379-3678 for urgent stock)',
    transitAndHandling: 'By scheduled appointment synchronized with weekly cold-chain arrivals',
    packagingAndCost: 'Chilled handoff ready for ceremony; $0 shipping fee at pickup hubs',
  },
];

export const DEFAULT_STORE_FAQS: readonly GeoFaqItem[] = [
  {
    question: 'How long does cold-chain delivery take across the USA?',
    answer:
      'Once harvested and prepared in South India and cleared through our Fontana, California hub or Midwest facility, orders ship via FedEx or UPS overnight air cargo and arrive within 24 to 48 hours. All flowers travel in insulated thermal boxes packed with food-grade ice gel packs.',
  },
  {
    question: 'What is the 10-day cooling window for fresh Indian flowers?',
    answer:
      'Fresh Madurai jasmine (Mallipoo), handcrafted garlands, and sacred pooja leaves require a 10-day advance booking window so farms can harvest fresh buds, pre-cool the stems, and reserve priority cold-chain air cargo scheduled ahead of your ceremony date. For urgent last-minute needs within 7 days, call +1 (909) 379-3678 to check live hub stock.',
  },
  {
    question: 'Which US cities offer local pickup for garlands and pooja flowers?',
    answer:
      'Local pickup is available at our Fontana, CA headquarters (14922 Bobcat Lane) and Midwest branch in Inver Grove Heights, MN (6893 Alverno Ln), along with scheduled pickup hubs in Houston TX, Tampa FL, Sacramento CA, Livermore CA, and Reminderville / Ohio Hub, OH.',
  },
  {
    question: 'How do I choose the right Indian wedding garland length: 2.5 ft vs 3 ft vs 3.5 ft?',
    answer:
      'For most couples between 5\'4" and 5\'10", a 3.0 ft (36-inch) garland drapes naturally at chest-to-waist level without feeling heavy during the Jai Mala or Varmala exchange. Choose 2.5 ft for petite frames or lightweight floral comfort, and 3.5–4.0 ft for taller grooms or dramatic photo layering.',
  },
  {
    question: 'How should I store fresh Madurai jasmine and garlands when they arrive?',
    answer:
      'Keep uncut jasmine strands and wedding garlands sealed inside their insulated chill bags or transfer them to an airtight food-grade container inside your refrigerator crisper drawer (around 36–40°F) away from ethylene-producing fruits until 30–60 minutes before your ritual.',
  },
];

const WEDDING_GARLAND_FAQS: readonly GeoFaqItem[] = [
  {
    question: 'Are wedding garlands (Jai Mala / Varmala) sold individually or in pairs?',
    answer:
      'Check each product option selector: most wedding garland listings allow selecting standard lengths (`2.5 ft`, `3.0 ft`, `3.5 ft`) priced in USD for handcrafted ceremony pairs or single custom garlands. Every piece is strung with fresh carnations, button roses, baby\'s breath, orchids, or lotus blooms.',
  },
  {
    question: 'When should my wedding garlands arrive before the ceremony?',
    answer:
      'Select an event/delivery date 1 to 2 days before your Muhurtham or Sangeet so the cold-chain shipment has buffer time against courier weather delays and stays fresh in refrigeration until your ceremony.',
  },
  ...DEFAULT_STORE_FAQS.slice(0, 3),
];

const VENI_JADAI_FAQS: readonly GeoFaqItem[] = [
  {
    question: 'What is the difference between a bridal Veni (Jadai) Gajra and loose Mallipoo strings?',
    answer:
      'A Veni or Jadai is a pre-woven floral hair piece curved or tapered to fit buns and braids for Bharatanatyam, Kuchipudi, and South Indian bridal hairstyles, whereas loose Mallipoo or Mullai strings are continuous threaded jasmine strands measured in feet for wrapping.',
  },
  {
    question: 'How long do fresh jasmine hair Venis stay fragrant without wilting?',
    answer:
      'Kept chilled at 36–40°F inside a breathable dampened pouch or container away from direct airflow, fresh Madurai Mallipoo and button-rose Venis retain crisp white buds and signature fragrance for 2 to 4 days.',
  },
  ...DEFAULT_STORE_FAQS.slice(0, 3),
];

const STRINGS_LEAVES_FAQS: readonly GeoFaqItem[] = [
  {
    question: 'Are pooja leaves (mango, betel, bilva, banana) shipped fresh or frozen across the USA?',
    answer:
      'All mango leaf thoranam bunches, betel (Paan) leaves, bilva/vilvam sprigs, and whole banana leaves are shipped fresh (never frozen) inside insulated boxes chilled with cold-pack buffers so leaves stay pliable and vibrant for rituals and prasad service.',
  },
  {
    question: 'What quantity of jasmine strings or loose flowers should I order for a home pooja?',
    answer:
      'A 5 ft Mullai or Madurai jasmine string comfortably drapes a medium home altar portrait or doorway arch, while 100g packets of Orange Button Rose or loose Marigold petals provide full floral archana offerings for 2 to 4 ritual platters.',
  },
  ...DEFAULT_STORE_FAQS.slice(0, 3),
];

export function getGeoFaqsForContext(context?: {
  categorySlug?: string;
  categoryName?: string;
}): GeoFaqItem[] {
  const slug = (context?.categorySlug || '').toLowerCase();
  const name = (context?.categoryName || '').toLowerCase();

  if (slug.includes('wedding') || name.includes('wedding') || slug.includes('varmala')) {
    return [...WEDDING_GARLAND_FAQS];
  }
  if (slug.includes('veni') || slug.includes('jadai') || name.includes('veni') || name.includes('jadai')) {
    return [...VENI_JADAI_FAQS];
  }
  if (
    slug.includes('string') ||
    slug.includes('leaves') ||
    slug.includes('pooja') ||
    name.includes('string') ||
    name.includes('leaves')
  ) {
    return [...STRINGS_LEAVES_FAQS];
  }

  return [...DEFAULT_STORE_FAQS];
}

export function buildFaqPageJsonLd(faqs: readonly GeoFaqItem[], url?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    ...(url ? { url } : {}),
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function buildOrganizationAggregateRatingJsonLd(
  siteUrl: string,
  reviews: Array<{ rating?: number | string }>
) {
  const validRatings = (reviews || [])
    .map((r) => Number(r?.rating))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);

  if (validRatings.length === 0) return null;

  const avg = validRatings.reduce((acc, cur) => acc + cur, 0) / validRatings.length;

  return {
    '@context': 'https://schema.org',
    '@type': ['Florist', 'Store', 'Organization'],
    '@id': `${siteUrl}/#organization`,
    name: 'Indian-Flowers.com',
    url: siteUrl,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: avg.toFixed(1),
      reviewCount: validRatings.length,
      bestRating: '5',
      worstRating: '1',
    },
  };
}
