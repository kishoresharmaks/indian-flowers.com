# Storefront v2.0.0 Design Specification

- **Theme ID:** `indian-flowers-v2`
- **Version:** `2.0.0` (`development`)
- **Design Direction:** Editorial luxury floral boutique tailored to the US Indian floral market (USD `$`), combining generous whitespace, warm ivory canvases, deep botanical greens, and restrained muted floral pink accents.
- **Isolation Strategy:** All v2 CSS variables and utility classes are scoped under `.sf-v2` inside `components/storefront/themes/v2/styles/v2-theme.css` so `/admin`, `/admin/billing`, and `app/globals.css` remain untouched.

## 1. Color System (Scoped `--sf-v2-*` Tokens)

| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas Primary** | `--sf-v2-ivory` | `#FAF6F0` | Warm editorial page canvas and alternating bands |
| **Canvas Soft** | `--sf-v2-ivory-soft` | `#FBF9F4` | Subtle editorial highlight surfaces and review backgrounds |
| **Surface Card** | `--sf-v2-surface` | `#FFFFFF` | Product cards, drawers, modals, input surfaces |
| **Surface Elevated** | `--sf-v2-surface-tinted` | `#F4F8F4` | Botanical soft wash cards and subtle hover surfaces |
| **Brand Deep** | `--sf-v2-brand-950` | `#0B3B24` | Announcement bar, primary footer, high-contrast badges |
| **Brand Heading** | `--sf-v2-brand-900` | `#134633` | Editorial headings, active navigation links |
| **Brand Hover** | `--sf-v2-brand-800` | `#1C563F` | Primary CTA hover / pressed state |
| **Brand Primary** | `--sf-v2-brand-700` | `#2F6B4F` | Primary CTA buttons, active filters, focus accents |
| **Brand Soft** | `--sf-v2-brand-100` | `#EAF2EC` | Active category pill tint, subtle success badges |
| **Floral Pink Strong** | `--sf-v2-rose-700` | `#A83D5A` | Sale tags, high-contrast floral highlights |
| **Floral Pink Accent** | `--sf-v2-rose-600` | `#C85A78` | Eyebrows, limited editorial accents, hairline details |
| **Floral Pink Tint** | `--sf-v2-rose-100` | `#FBECEF` | Soft floral badge wash |
| **Text Primary** | `--sf-v2-text` | `#18231F` | Primary copy and product titles |
| **Text Muted** | `--sf-v2-text-muted` | `#5B655F` | Subtitles, metadata, secondary descriptions |
| **Border Subtle** | `--sf-v2-border` | `#E5E7EB` | Hairline dividers and card outlines |
| **Border Warm** | `--sf-v2-border-warm` | `#E6DFD3` | Editorial card framing on ivory canvases |

## 2. Typography System

- **Primary Font Family:** `var(--font-plus-jakarta), system-ui, -apple-system, sans-serif` (preserving `Plus Jakarta Sans` initially per Architecture Amendment Section C).
- **Scale & Roles:**
  - **Display Hero (`h1`)**: `clamp(2rem, 4vw, 3.25rem)` (`32px` mobile → `52px` desktop), weight `700`, line-height `1.12`, letter-spacing `-0.035em`.
  - **Section Heading (`h2`)**: `clamp(1.5rem, 2.8vw, 2.25rem)` (`24px` → `36px`), weight `700`, line-height `1.2`, letter-spacing `-0.03em`.
  - **Editorial Subheading (`h3`)**: `clamp(1.25rem, 2vw, 1.75rem)` (`20px` → `28px`), weight `700`, line-height `1.25`, letter-spacing `-0.025em`.
  - **Product Title**: `0.9375rem` (`15px`), weight `600`, line-height `1.45`, letter-spacing `-0.015em`.
  - **Product Price**: `1rem` (`16px`), weight `700`, `font-variant-numeric: tabular-nums`.
  - **Body Copy**: `0.9375rem`–`1rem` (`15px`–`16px`), weight `400`, line-height `1.65`.
  - **Eyebrow / Badge**: `0.6875rem`–`0.75rem` (`11px`–`12px`), weight `600`, uppercase, letter-spacing `0.12em`.

## 3. Spacing, Containers, Radii & Shadows

- **Base Grid:** `4px` unit (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `40px`, `48px`, `64px`, `80px`, `96px`).
- **Containers:** Editorial (`680px`), Standard (`1280px`), Wide Storefront (`1400px`), Ultra-Wide (`1480px`), with `16px` mobile / `24px` tablet / `32px` desktop horizontal gutters.
- **Breakpoints:** `360px` (compact mobile), `390px` (mobile), `640px` (`sm`), `768px` (`md` tablet), `1024px` (`lg` laptop), `1280px` (`xl`), `1440px` (`2xl` desktop), `1920px` (`3xl` ultra-wide).
- **Border Radius:**
  - `xs`: `6px` (micro badges, inputs)
  - `sm`: `10px` (buttons, form controls)
  - `md`: `16px` (product & category cards)
  - `lg`: `24px` (editorial hero frames, feature panels, drawers)
  - `pill`: `9999px` (navigation pills, filter chips)
- **Shadow Elevation (Restrained Editorial):**
  - `card`: `0 1px 3px rgba(11, 59, 36, 0.04), 0 1px 2px rgba(24, 35, 31, 0.04)`
  - `cardHover`: `0 12px 28px -8px rgba(11, 59, 36, 0.12), 0 4px 12px -4px rgba(24, 35, 31, 0.06)`
  - `floating`: `0 20px 44px -12px rgba(11, 59, 36, 0.16)`
  - `drawer`: `-16px 0 48px rgba(11, 59, 36, 0.14)`

## 4. Component Variants & Motion Conventions

- **Button Variants (`.sf-v2-btn-*`):**
  - `primary`: `#2F6B4F` background, `#FFFFFF` text, hover `#1C563F`
  - `deep`: `#0B3B24` background, `#FFFFFF` text, hover `#134633`
  - `secondary`: `#FFFFFF` background, `1px solid #2F6B4F`, `#134633` text, hover `#F4F8F4`
  - `ghost`: transparent background, `#134633` text, hover `#EAF2EC`
  - `rose`: `#A83D5A` background, `#FFFFFF` text (reserved for featured/ceremonial highlights)
- **Card Variants (`.sf-v2-card-*`):**
  - `product`: `#FFFFFF` surface, `1px solid #E5E7EB`, `16px` radius, subtle shadow lift on hover
  - `editorial`: `#FBF9F4` surface, `1px solid #E6DFD3`, `24px` radius
  - `botanical`: `#F4F8F4` surface, `1px solid #D9E6DC`, `24px` radius
- **Motion Conventions:**
  - `fast`: `150ms cubic-bezier(0.22, 1, 0.36, 1)` (hover states, button feedback)
  - `normal`: `240ms cubic-bezier(0.22, 1, 0.36, 1)` (card lifts, dropdowns)
  - `slow`: `360ms cubic-bezier(0.22, 1, 0.36, 1)` (drawers, modals, hero transitions)
  - Full `prefers-reduced-motion: reduce` support disabling non-essential transforms/transitions.
