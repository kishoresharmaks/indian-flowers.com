# Storefront Theme Changelog

All storefront theme releases and staged milestones are recorded here alongside their Git reference, changed components, test results, and rollback target.

---

## [v2.0.0-dev] — In Progress (`feat/storefront-redesign`)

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
