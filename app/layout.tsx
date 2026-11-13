import type { Metadata } from "next";
import localFont from "next/font/local";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import StorefrontGlobalNav from "@/components/StorefrontGlobalNav";
import TawkChat from "@/components/TawkChat";
import ProductShareModal from "@/components/ProductShareModal";
import JsonLd from "@/components/JsonLd";
import { DEFAULT_OG_IMAGE, SITE_BRAND, SITE_ALTERNATE_NAMES } from "@/lib/seo";
import { SOCIAL_LINKS_DEFAULT } from "@/lib/storefrontDefaults";
import "./globals.css";

// Self-hosted Plus Jakarta Sans via next/font/local — eliminates build-time
// external Google Fonts network calls that fail on Linux VPS with TypeError: Cannot read properties of null
const plusJakartaSans = localFont({
  src: "../public/fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-plus-jakarta",
  display: "swap",
  weight: "400 800",
});

const CANONICAL_SITE_URL = (
  process.env.CANONICAL_SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://indian-flowers.com"
).replace(/\/$/, "");

export function generateMetadata(): Metadata {
  const siteUrl = CANONICAL_SITE_URL;
  return {
  title: {
    default: "Indian-Flowers.com | Fresh Garlands, Flowers & Pooja USA",
    template: "%s | Indian-Flowers.com",
  },
  description:
    "Fresh Indian flowers, handcrafted Jai Mala wedding garlands, Madurai jasmine strings, and sacred pooja leaves delivered overnight across the USA.",
  authors: [{ name: SITE_BRAND }],
  creator: SITE_BRAND,
  publisher: SITE_BRAND,
  applicationName: SITE_BRAND,
  category: "Florist / E-Commerce",
  classification: "Fresh Indian Floral Delivery",
  formatDetection: {
    telephone: true,
    address: true,
    email: true,
  },
  metadataBase: new URL(siteUrl),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Indian-Flowers.com | Fresh Garlands, Flowers & Pooja USA",
    description:
      "Fresh flowers, handcrafted garlands, jasmine strings, and ceremonial pooja leaves delivered fresh across the United States.",
    url: siteUrl,
    siteName: SITE_BRAND,
    images: [{ ...DEFAULT_OG_IMAGE }],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Indian-Flowers.com | Fresh Garlands & Flowers USA",
    description:
      "Authentic fresh Indian flowers, handcrafted garlands, jasmine strings, and ceremonial essentials delivered fresh across the USA.",
    images: [DEFAULT_OG_IMAGE.url],
    creator: "@IndianFlowersUS",
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=5", sizes: "any" },
      { url: "/the-indian-flowers-emblem-sm.webp?v=5", sizes: "128x128", type: "image/webp" },
      { url: "/the-indian-flowers-emblem.png?v=5", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=5",
    apple: [
      { url: "/apple-touch-icon.png?v=5", sizes: "180x180", type: "image/png" },
    ],
  },
  };
}

function buildRootSchemaGraph(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["Florist", "Store", "Organization"],
        "@id": `${siteUrl}/#organization`,
        name: SITE_BRAND,
        alternateName: [...SITE_ALTERNATE_NAMES],
        url: siteUrl,
        logo: `${siteUrl}/the-indian-flowers-logo.webp?v=9`,
        image: `${siteUrl}${DEFAULT_OG_IMAGE.url}`,
        description:
          "Fresh Indian flowers, handcrafted Jai Mala wedding garlands, temple garlands, Madurai jasmine strands, and sacred pooja leaves delivered across the United States.",
        telephone: "+1-909-379-3678",
        email: "indianflowersorder@gmail.com",
        address: {
          "@type": "PostalAddress",
          streetAddress: "14922 Bobcat Lane",
          addressLocality: "Fontana",
          addressRegion: "CA",
          postalCode: "92336",
          addressCountry: "US",
        },
        geo: {
          "@type": "GeoCoordinates",
          latitude: 34.148,
          longitude: -117.489,
        },
        priceRange: "$$",
        currenciesAccepted: "USD",
        paymentAccepted: "Credit Card, Debit Card, Online Payment",
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
              "Sunday",
            ],
            opens: "07:00",
            closes: "20:00",
          },
        ],
        subOrganization: [
          {
            "@type": "Florist",
            "@id": `${siteUrl}/#branch-midwest`,
            name: `${SITE_BRAND} — Midwest Branch`,
            url: siteUrl,
            telephone: "+1-909-379-3678",
            priceRange: "$$",
            address: {
              "@type": "PostalAddress",
              streetAddress: "6893 Alverno Ln",
              addressLocality: "Inver Grove Heights",
              addressRegion: "MN",
              postalCode: "55077",
              addressCountry: "US",
            },
            areaServed: {
              "@type": "Country",
              name: "United States",
            },
            parentOrganization: {
              "@id": `${siteUrl}/#organization`,
            },
          },
        ],
        areaServed: {
          "@type": "Country",
          name: "United States",
        },
        sameAs: [
          "https://theindianflowers.com",
          SOCIAL_LINKS_DEFAULT.facebook,
          SOCIAL_LINKS_DEFAULT.instagram,
          SOCIAL_LINKS_DEFAULT.youtube,
          SOCIAL_LINKS_DEFAULT.pinterest,
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: SITE_BRAND,
        description:
          "Fresh Indian Flowers, Garlands & Pooja Essentials Delivered Across USA",
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${siteUrl}/shop?search={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
        inLanguage: "en-US",
      },
    ],
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const siteUrl = CANONICAL_SITE_URL;
  const rootSchemaGraph = buildRootSchemaGraph(siteUrl);
  return (
    <html lang="en" className={`${plusJakartaSans.variable} font-sans`}>
      <head>
        {/* Issue #2: Raw Google Fonts <link> tags removed — next/font/google handles
            font loading above with zero render-blocking network requests. */}
        <meta name="theme-color" content="#0B3B24" />
        <JsonLd data={rootSchemaGraph} />
      </head>
      <body className="min-h-screen bg-white text-gray-900 antialiased flex flex-col justify-between">
        <GoogleAnalytics />
        {children}
        <StorefrontGlobalNav />
        <TawkChat />
        <CookieConsentBanner />
        <ProductShareModal />
      </body>
    </html>
  );
}
