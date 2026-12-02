# Storefront v1.0.0 Baseline Inventory

- **Tag:** `storefront-v1.0.0`
- **Commit:** `355559f`
- **Branch:** `main`
- **Application Stack:** Next.js `14.2.5`, React `18.3.1`, TypeScript `5.5.4`, Tailwind CSS `3.4.10`, MongoDB + Mongoose, Stripe, FedEx shipping engine, US tax engine.

## Storefront Routes (v1.0.0)

| Route | Entry File | Notes |
| :--- | :--- | :--- |
| `/` | `app/page.tsx` → `components/home/CustomerStoreClient.tsx` | ISR (`revalidate = 3600`), hero LCP `<link rel="preload">`, FAQ & Org JSON-LD |
| `/shop` | `app/shop/page.tsx` → `app/shop/ShopClientPage.tsx` | Dynamic SSR catalog with filters, sorting, pagination |
| `/product-category/[slug]` | `app/product-category/[slug]/page.tsx` → `CategoryClientPage.tsx` | Dynamic SSR category/subcategory archive + JSON-LD |
| `/product/[id]` | `app/product/[id]/page.tsx` → `ProductClientRedirect.tsx` → `components/ProductDetail.tsx` | Dynamic SSR PDP + Product/Breadcrumb JSON-LD |
| `/checkout/success` | `app/checkout/success/page.tsx` | Order confirmation (`canvas-confetti`, GA4 `trackPurchase`) |
| `/account`, `/login`, `/register`, `/forgot-password` | `app/account/page.tsx`, `app/login/page.tsx`, `app/register/page.tsx`, `app/forgot-password/page.tsx` | Customer auth & order history |
| `/about`, `/contact`, `/blog`, `/blog/[slug]`, `/policy/[slug]` | Corresponding App Router `page.tsx` files | Informational, contact, blog, and policy pages |
| `/cart`, `/checkout` | `next.config.mjs` permanent redirects | Redirect to `/?action=cart` and `/?action=checkout` |

## Shared Global Layout & Chrome (v1.0.0)

- `app/layout.tsx`: Self-hosted `PlusJakartaSans-Variable.woff2` (`--font-plus-jakarta`), root `Organization`/`WebSite` JSON-LD, `GoogleAnalytics`, `StorefrontGlobalNav`, `TawkChat`, `CookieConsentBanner`, `ProductShareModal`.
- `app/globals.css`: Base Tailwind layers and global typography/scrollbar styling (shared across storefront and `/admin`).
- `components/StorefrontGlobalNav.tsx`: Syncs `cart` / `if_cart`, `if_wishlist`, `if_customer` and renders `CartDrawer`, `WishlistDrawer`, `MobileBottomNav`, `ItemAddedNotification`.
- `lib/designTokens.ts` & `tailwind.config.ts`: Centralized v1 `"The Flower House"` tokens (`brand-*`, `rose-*`, `ivory`, `Plus Jakarta Sans`).

## Protected Boundaries (Zero Edits Allowed)

- Backend & APIs: `app/api/**`, `models/**`
- Admin, Billing & Licensing: `app/admin/**`, `components/admin/**`, `components/billing/**`, `components/licensing/**`, `lib/licensing/**`
- Config, Middleware & SEO: `middleware.ts`, `next.config.mjs`, `app/robots.ts`, `app/sitemap.ts`, `app/manifest.ts`, `app/llms-full.txt/**`, `app/wp-content/**`
- Core Utilities & Engines: `lib/tax/**`, `lib/shipping/**`, `lib/stripe*`, `lib/razorpay.ts`, `lib/storefrontData.ts`, `lib/checkoutValidation.ts`, `lib/currency.ts`, `lib/delivery.ts`, `lib/dateUtils.ts`, `lib/heroImage.ts`, `lib/imageUrl.ts`, `lib/geoContent.ts`, `lib/gtag.ts`, `lib/seo.ts`
