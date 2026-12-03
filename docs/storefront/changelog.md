# Storefront Theme Changelog

All storefront theme releases and staged milestones are recorded here alongside their Git reference, changed components, test results, and rollback target.

---

## [v2.0.0-dev] — In Progress (`feat/storefront-redesign`)

### Stage 8 — Accessibility & Mobile Performance Polish (`2026-12-03`)
- **Theme Version:** `2.0.0` (`development`)
- **Base Commit / Rollback Reference:** `storefront-v1.0.0` (`355559f`) / Stage 6 (`b33ad47`)
- **Changed Files:**
  - `components/storefront/themes/v2/home/ReviewsShowcase.tsx` (added `role="img"` to star rating containers for `aria-prohibited-attr`)
  - `components/storefront/themes/v2/styles/tokens.ts` & `components/storefront/themes/v2/styles/v2-theme.css` (darkened `--sf-v2-text-muted` `#525c56` and `--sf-v2-text-subtle` `#5e6861` for WCAG AA >= 4.5:1 contrast)
  - `components/CustomOrderSection.tsx`, `components/GeoFaqAndComparisonSection.tsx`, `components/ProductDetail.tsx`, `components/home/EventDeliveryChecker.tsx`, `components/search/PredictiveSearch.tsx` (updated subtle/rose light-surface text contrast to `#A83D5A` / `#525B66` / `stone-600` / `gray-600`)
  - `components/storefront/themes/v2/layout/StoreHeader.tsx` (aligned Cart button visible & screen-reader text via inline `.sr-only`; lazy-loaded `MobileNav` on drawer open)
  - `components/storefront/themes/v2/home/HeroSection.tsx` & `components/storefront/themes/v2/layout/DesktopNav.tsx` (expanded hero carousel indicator targets to `>= 28×28px` and desktop dropdown toggles to `>= 26×26px` without changing visual compactness)
  - `components/home/CustomerStoreClient.tsx` (split below-the-fold sections with `next/dynamic(..., { ssr: true })`, added `contentVisibility: 'auto'` on below-the-fold sections, delayed Quick View idle preload)
  - `components/GoogleAnalytics.tsx` (kept `google-analytics-init` + Consent Mode v2 at `afterInteractive` while loading external `gtag/js` via `lazyOnload`)
  - `components/TawkChat.tsx` (aligned button label semantics via mobile `.sr-only` and increased passive no-interaction idle timer to `10000ms`)
- **Test Results:**
  - `npx tsc --noEmit`: Passed (`exit 0`)
  - `npm run build`: Passed (`exit 0`, `55/55` static pages, `/` First Load JS reduced `180 kB` -> `160 kB`)
  - `npm test`: `61 passed, 1 failed` (`exit 1`; pre-existing failure in test #7 `config.pickupLocations.includes('Denver, CO')` vs protected `lib/companyConfig.ts`; zero regressions)
  - `git diff --check`: Passed (`exit 0`)
  - Lighthouse (`next start` production build): Mobile & Desktop Accessibility `100` (`0` failed audits across 3 runs each), SEO `100`; Mobile Performance improved `72 -> 79` median (TBT `1,070ms -> 644ms`, SI `3.5s -> 1.76s`; single post-`GoogleAnalytics.tsx`-restore verification run `Perf 75 / A11y 100 / TBT 809ms / CLS 0`); Desktop Performance `100` (`TBT 4ms` median, `CLS 0.0025`).
  - SSR HTML completeness, progressive scroll rendering, hero carousel, dropdowns/drawers, Quick View/Wishlist/Cart, PDP sticky controls, and `/admin/login` isolation verified on `next start`.

### Stage 6 — Responsive Refinement & Visual Polish (`2026-12-02`)
- **Theme Version:** `2.0.0` (`development`)
- **Base Commit / Rollback Reference:** `storefront-v1.0.0` (`355559f`) / Stage 5 (`8c6b90d`)
- **Changed Files:**
  - `components/TawkChat.tsx` (compact circular mobile chat trigger `< md`, synced live Tawk.to visibility & SPA script reload detection so floating chat clears above-the-fold hero typography `< 160px` on mobile `/`, `EventDeliveryChecker` `< 260px` on tablet `768px–1023px` `/`, and PDP sticky bar `< 640px` `/product/[id]`, then reappears on scroll; desktop `>= 1024px` unchanged)
  - `components/MobileBottomNav.tsx` (aligned `WhatsAppFloatingButton` visibility above the fold `< 160px` on mobile `/` and positioned at `bottom-[132px] sm:bottom-[72px]` on `/product/` routes so it clears the PDP sticky action bar)
  - `components/ProductDetail.tsx` (stacked mobile sticky action bar at `bottom-[60px]` above `MobileBottomNav` and increased root bottom padding `pb-32` `< sm`)
  - `components/storefront/themes/v2/home/HeroSection.tsx` (per-active-slide `mobileImage` aspect calculation preventing portrait stretching of landscape-only slides, moved banner pagination indicator cleanly below image frame, single-line mobile eyebrow pill)
  - `components/storefront/themes/v2/layout/AnnouncementBar.tsx` (replaced mobile ellipsis truncation with wrapped concise `"Overnight Cold-Chain via FedEx & Southwest"`)
  - `components/storefront/themes/v2/layout/StoreHeader.tsx` (tightened mobile header gaps and logo container min-width for `360px` viewports)
  - `components/ProductQuickViewModal.tsx` (added `"View Full Product Page"` `<Link>` to `/product/${product.slug || product._id}` in both mobile and desktop footers)
  - `components/WishlistDrawer.tsx` (added `Escape` key handler calling `onClose()`)
- **Test Results:**
  - `npx tsc --noEmit`: Passed (`exit 0`)
  - `npm run build`: Passed (`exit 0`, `55/55` static pages generated)
  - `npm test`: `61 passed, 1 failed` (`exit 1`; pre-existing failure in test #7 `config.pickupLocations.includes('Denver, CO')` vs protected `lib/companyConfig.ts`; zero regressions)
  - `git diff --check`: Passed (`exit 0`)
  - 7-Viewport Browser Matrix (`360×800`, `390×844`, `430×932`, `768×1024`, `1024×768`, `1440×900`, `1920×1080`) + Stage 5 routes (`/shop`, `/product/[id]`, `/product-category/[slug]`, `/login`, `/register`, `/about`, `/contact`, `/blog`, `/policy/shipping-policy`, `/checkout/success`, `/admin/login`): Passed with zero horizontal overflow, verified Quick View -> PDP link, `WishlistDrawer` `Escape`, `CartDrawer` add/qty/remove, and confirmed admin isolation.
- **Known Issues (Unmodified Protected Scope):**
  - Pre-existing React DOM warning `Invalid DOM property 'fetchpriority'` from protected `app/page.tsx`.
  - Pre-existing `Denver, CO` assertion failure in `npm test` against protected `lib/companyConfig.ts`.
  - `[GSI_LOGGER]: The given origin is not allowed for the given client ID.` console message on `/register` under `localhost`.

### Stage 5 — Shopping, Product, Account & Informational Pages (`2026-12-02`)
- **Theme Version:** `2.0.0` (`development`)
- **Base Commit / Rollback Reference:** `storefront-v1.0.0` (`355559f`) / Stage 4 (`f3f4570`)
- **Changed Files:**
  - `app/shop/ShopClientPage.tsx` (`.sf-v2` wrapper, `StoreHeader`, `StoreFooter`, V2 `ProductCard`, `EmptyState`, preserved SSR query/pagination/filters)
  - `app/product-category/[slug]/CategoryClientPage.tsx` (`.sf-v2` wrapper, `StoreHeader`, `StoreFooter`, V2 `ProductCard`, `EmptyState`, V2 editorial hero card, preserved subcategory pills/pagination)
  - `app/product/[id]/ProductClientRedirect.tsx` & `components/ProductDetail.tsx` (`.sf-v2` wrapper, `StoreHeader`, `StoreFooter`, V2 `ProductCard` for related items, preserved variants/pricing/wishlist/CustomOrderModal/lightbox)
  - `app/account/page.tsx`, `app/login/page.tsx`, `app/register/page.tsx` (`.sf-v2` wrapper, `StoreHeader`, `StoreFooter`, V2 editorial cards while preserving Google Sign-In, redirects, validation, profile/orders/loyalty)
  - `app/checkout/success/page.tsx` (`.sf-v2` wrapper, V2 cards/buttons, `StoreFooter`, preserved Stripe polling & GA4 tracking)
  - `app/about/page.tsx`, `app/contact/page.tsx`, `app/blog/page.tsx`, `app/blog/[slug]/page.tsx`, `app/policy/[slug]/page.tsx` (`.sf-v2` wrapper, `StoreHeader`, `StoreFooter`, consistent botanical/ivory framing while preserving JSON-LD, metadata, and contact API)
- **Bug Fixes:** None.
- **Test Results:**
  - `npx tsc --noEmit`: Passed (`exit 0`)
  - `npm run build`: Passed (`exit 0`, 55/55 static pages generated)
  - `npm test`: `61 passed, 1 failed` (known baseline failure in test #7 `config.pickupLocations.includes('Denver, CO')` vs protected `lib/companyConfig.ts`; zero regressions)
  - `git diff --check`: Passed (`exit 0`)
  - Protected-file diff vs `storefront-v1.0.0`: Zero protected files modified.
- **Known Issues:**
  - Stage 6 responsive polish (`360px`–`1920px`) & Stage 7 full QA/RC pending.
  - Pre-existing test #7 `Denver, CO` assertion failure in protected `lib/companyConfig.ts`.

### Stage 4 — V2 Homepage Redesign (`2026-12-02`)
- **Theme Version:** `2.0.0` (`development`)
- **Base Commit / Rollback Reference:** `storefront-v1.0.0` (`355559f`) / Stage 3 (`1df88a5`)
- **Changed / Added Files:**
  - `components/storefront/themes/v2/home/` (`HeroSection.tsx`, `FeaturedCategories.tsx`, `FeaturedProductsSection.tsx`, `EditorialCollectionsSection.tsx`, `OccasionShowcase.tsx`, `BrandStorySection.tsx`, `ReviewsShowcase.tsx`, `NewsletterSection.tsx`, `index.ts`)
  - `components/home/CustomerStoreClient.tsx` (wired `.sf-v2` wrapper, scoped `v2-theme.css`, and V2 presentation sections while keeping all state, cart/wishlist, tax, FedEx, Stripe/Razorpay/COD, tracking, and newsletter handlers untouched)
- **New Visual Features:** Editorial V2 homepage composition on Warm Ivory (`#FAF6F0`), Botanical Green (`#0B3B24` / `#2F6B4F`), and Muted Floral Rose (`#C85A78` / `#A83D5A`) preserving `EventDeliveryChecker`, `CustomOrderSection`, `GeoFaqAndComparisonSection`, `CartDrawer`, `WishlistDrawer`, `ProductQuickViewModal`, `FloatingCartBar`, and checkout modals.
- **Bug Fixes:** Fixed `ReviewItem` field mapping (`customerName`, `productName`) in `ReviewsShowcase.tsx` caught by `npx tsc --noEmit`.
- **Test Results:** Verified with `npx tsc --noEmit`, `npm test`, `npm run build`, and `git diff --check`.
- **Known Issues:**
  - Stage 5 shopping/catalog/account subpages (`/shop`, `/product/[id]`, `/product-category/[slug]`, `/account`, `/login`, `/register`, `/about`, `/contact`, `/blog`, `/policy`) still render `v1.0.0` layouts until Stage 5.
  - Pre-existing test #7 `Denver, CO` assertion failure in protected `lib/companyConfig.ts`.

### Stage 3 — Shared Contracts, UI Primitives & Layout Components (`2026-12-02`)
- **Theme Version:** `2.0.0` (`development`)
- **Base Commit / Rollback Reference:** `storefront-v1.0.0` (`355559f`) / Stage 2 (`26663b2`)
- **Changed / Added Files:**
  - `components/storefront/shared/contracts/storefront.ts`
  - `components/storefront/shared/data-adapters/catalogAdapter.ts`
  - `components/storefront/themes/v2/ui/` (`Button.tsx`, `SectionHeading.tsx`, `Badge.tsx`, `Card.tsx`, `ProductSkeleton.tsx`, `EmptyState.tsx`, `index.ts`)
  - `components/storefront/themes/v2/layout/` (`AnnouncementBar.tsx`, `StoreHeader.tsx`, `DesktopNav.tsx`, `MobileNav.tsx`, `MobileBottomNav.tsx`, `StoreFooter.tsx`, `index.ts`)
  - `components/storefront/themes/v2/product/` (`ProductCard.tsx`, `ProductCarousel.tsx`, `index.ts`)
- **New Visual Features:** Created `.sf-v2`-isolated UI primitives, sticky StoreHeader + mega-menu DesktopNav + accessible MobileNav + MobileBottomNav + StoreFooter, and ProductCard/ProductCarousel preserving all existing USD pricing, image optimization, stock/custom-order badges, wishlist/share, and category/product URLs.
- **Bug Fixes:** None (existing `v1.0.0` routes untouched; `StorefrontGlobalNav.tsx` and state managers unchanged).
- **Test Results:**
  - `npx tsc --noEmit`: Passed (`exit 0`)
  - `npm run build`: Passed (`exit 0`, 55/55 static pages generated)
  - `npm test`: `61 passed, 1 failed` (known baseline failure in test #7 `config.pickupLocations.includes('Denver, CO')` vs protected `lib/companyConfig.ts`; zero regressions from Stage 3)
  - Protected-file diff vs `storefront-v1.0.0`: Zero protected files modified.
- **Known Issues:**
  - Stage 4–6 homepage & catalog/cart/account views not yet wired; live routes continue rendering `v1.0.0` until Stage 4/5 integration (so live browser preview of `v2` components begins in Stage 4).
  - Pre-existing test #7 `Denver, CO` assertion failure in protected `lib/companyConfig.ts`.

### Stage 2 — Design System & Release Scaffolding (`2026-12-02`)
- **Theme Version:** `2.0.0` (`development`)
- **Base Commit / Rollback Reference:** `storefront-v1.0.0` (`355559f`)
- **Changed / Added Files:**
  - `.gitignore` (narrow exceptions for `docs/storefront/*.md`)
  - `docs/storefront/versioning.md`
  - `docs/storefront/changelog.md`
  - `docs/storefront/v1-baseline.md`
  - `docs/storefront/v2-design-spec.md`
  - `components/storefront/themes/v2/theme.meta.ts`
  - `components/storefront/themes/v2/styles/tokens.ts`
  - `components/storefront/themes/v2/styles/v2-theme.css`
- **New Visual Features:** Established isolated `.sf-v2` design tokens (Warm Ivory + Botanical Green + Muted Floral Pink palette, Plus Jakarta Sans typography scale, 4px spacing system, border-radius/shadow/container/motion tokens, button & card variant classes).
- **Bug Fixes:** None (Stage 2 foundation only; zero storefront route changes).
- **Test Results:**
  - `npx tsc --noEmit`: Passed (`exit 0`)
  - `npm run build`: Passed (`exit 0`, 55/55 static pages generated)
  - `npm test`: `61 passed, 1 failed` (pre-existing baseline assertion in test #7 `config.pickupLocations.includes('Denver, CO')` vs `lib/companyConfig.ts`; zero regressions from Stage 2)
  - `npm run lint`: Exited `1` (`next lint` prompted interactively because no `.eslintrc` config exists in `nexus-ecomm-cms`)
  - Protected-file diff vs `storefront-v1.0.0`: Zero protected files modified (only `.gitignore` modified; 7 new untracked Stage 2/docs files)
- **Known Issues:**
  - Stage 3–6 UI components not yet wired; live storefront still renders `v1.0.0` unchanged.
  - Pre-existing `Denver, CO` assertion failure in `npm test` (protected `lib/companyConfig.ts`).
  - `next lint` has no project ESLint config file yet.

---

## [v1.0.0] — Baseline (`storefront-v1.0.0`)

- **Theme Version:** `1.0.0`
- **Release Date:** `2026-12-02` (Baseline tagged prior to v2 redesign)
- **Git Commit:** `355559f` (`fix(seo): add legacy wordpress site icon endpoints to resolve google favicon crawler 404`)
- **Changed Components:** N/A (existing production storefront baseline).
- **Test Results:** Clean production baseline on `main`.
- **Rollback Reference:** `storefront-v1.0.0` (`355559f`).
