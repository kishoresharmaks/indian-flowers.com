import Category from '@/models/Category';
import {
  normalizeCategoryAssignments,
  sanitizeCategorySlug,
  validateCategoryCap,
} from '@/lib/categoryHelpers';
import { hasHtmlTags } from '@/lib/htmlUtils';
import { resolveCategorySlug } from '@/lib/categoryResolver';

const MOJIBAKE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\uFFFD/g, ''],
  [/[\u200B-\u200D\uFEFF]/g, ''],
  [/Ã¢â‚¬â„¢|â€™/g, "'"],
  [/Ã¢â‚¬Ëœ|â€˜/g, "'"],
  [/Ã¢â‚¬Å“|â€œ/g, '"'],
  [/Ã¢â‚¬\u009d|â€\u009d/g, '"'],
  [/Ã¢â‚¬â€œ|â€“/g, '-'],
  [/Ã¢â‚¬â€|â€”/g, '-'],
  [/Â\u00a0|\u00a0/g, ' '],
  [/Â(?=[©®°•·\s])/g, ''],
];

const DISALLOWED_MARKET_TERMS_RE =
  /₹|\bINR\b|\bRs\.\s*\d|\bRs\s+\d|\bRupees?\b|\bUPI\b|\bIFSC\b|\bGSTIN\b/i;

/**
 * Clean UTF-8/CP1252 mojibake and encoded punctuation entities from product copy
 * while leaving structural HTML tags intact when intentional rich markup is present.
 */
export function sanitizeStorefrontCopy(
  input: unknown,
  options?: { preserveHtml?: boolean }
): string {
  if (typeof input !== 'string') return '';
  let text = input;

  for (const [pattern, replacement] of MOJIBAKE_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  text = text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#8216;|&#8217;|&lsquo;|&rsquo;|&#0?39;|&apos;/gi, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/gi, '-')
    .replace(/&#036;/gi, '$');

  const isHtml = options?.preserveHtml && hasHtmlTags(text);
  if (!isHtml) {
    text = text.replace(/&quot;/gi, '"').replace(/&amp;/gi, '&').replace(/[ \t]+/g, ' ');
  }

  return text.trim();
}

/**
 * Detect Indian domestic currency markers (INR / Rs / UPI / IFSC / GSTIN)
 * forbidden on US storefront customer-facing pages.
 */
export function findDisallowedMarketTerm(fields: Array<unknown>): string | null {
  for (const val of fields) {
    if (typeof val !== 'string' || !val.trim()) continue;
    const match = val.match(DISALLOWED_MARKET_TERMS_RE);
    if (match) {
      return match[0];
    }
  }
  return null;
}

export interface ProductTaxonomyWriteInput {
  category?: string;
  categorySlug?: string;
  subcategory?: string;
  secondaryCategories?: any[];
  strictCatalogMatch?: boolean;
}

export interface ProductTaxonomyWriteResult {
  valid: boolean;
  error?: string;
  primaryCategory: string;
  primarySlug: string;
  subcategory: string;
  subcategorySlug: string;
  categories: Array<{ id?: number; name: string; slug: string }>;
}

/**
 * Resolve & validate primary/secondary categories and subcategories against live
 * Category documents before writing a product.
 */
export async function resolveProductCategoryWrite(
  input: ProductTaxonomyWriteInput
): Promise<ProductTaxonomyWriteResult> {
  const rawCategory = (input.category || '').trim();
  const rawCategorySlug = input.categorySlug
    ? sanitizeCategorySlug(input.categorySlug)
    : '';
  const rawSubcategory = (input.subcategory || '').trim();
  const rawSecondary = Array.isArray(input.secondaryCategories) ? input.secondaryCategories : [];

  if (rawSecondary.length > 0) {
    const capCheck = validateCategoryCap(rawSecondary.length);
    if (!capCheck.valid) {
      return {
        valid: false,
        error: capCheck.error,
        primaryCategory: rawCategory,
        primarySlug: rawCategorySlug,
        subcategory: rawSubcategory,
        subcategorySlug: sanitizeCategorySlug(rawSubcategory),
        categories: [],
      };
    }
  }

  const allCategories = await Category.find({}, 'name slug legacySlugs subcategories').lean();

  if (allCategories.length === 0) {
    const fallbackSlug = rawCategorySlug || sanitizeCategorySlug(rawCategory || 'general');
    const fallbackSubSlug = rawSubcategory ? sanitizeCategorySlug(rawSubcategory) : '';
    const normalized = normalizeCategoryAssignments(
      rawCategory || 'General',
      rawSecondary,
      fallbackSlug,
      fallbackSubSlug
    );
    return {
      valid: true,
      primaryCategory: normalized.primaryCategory,
      primarySlug: normalized.primarySlug,
      subcategory: rawSubcategory,
      subcategorySlug: fallbackSubSlug,
      categories: normalized.categories,
    };
  }

  const byKey = new Map<string, any>();
  for (const cat of allCategories) {
    const canonicalSlug = (cat.slug || sanitizeCategorySlug(cat.name)).toLowerCase().trim();
    if (cat.name) byKey.set(cat.name.toLowerCase().trim(), cat);
    if (canonicalSlug) byKey.set(canonicalSlug, cat);
    if (Array.isArray(cat.legacySlugs)) {
      for (const alias of cat.legacySlugs) {
        const cleanAlias = String(alias || '').toLowerCase().trim();
        if (cleanAlias) byKey.set(cleanAlias, cat);
      }
    }
  }

  const resolvedAliasSlug = rawCategorySlug
    ? await resolveCategorySlug(rawCategorySlug)
    : rawCategory
    ? await resolveCategorySlug(sanitizeCategorySlug(rawCategory))
    : '';

  const matchedCat =
    (resolvedAliasSlug && byKey.get(resolvedAliasSlug.toLowerCase())) ||
    (rawCategorySlug && byKey.get(rawCategorySlug.toLowerCase())) ||
    (rawCategory && byKey.get(rawCategory.toLowerCase())) ||
    (rawCategory && byKey.get(sanitizeCategorySlug(rawCategory))) ||
    null;

  if (input.strictCatalogMatch && !matchedCat) {
    return {
      valid: false,
      error: `Category "${rawCategory || rawCategorySlug}" does not exist in the catalog. Please select a valid category.`,
      primaryCategory: rawCategory,
      primarySlug: rawCategorySlug,
      subcategory: rawSubcategory,
      subcategorySlug: sanitizeCategorySlug(rawSubcategory),
      categories: [],
    };
  }

  const primaryName = matchedCat?.name || rawCategory || 'General';
  const primarySlug =
    matchedCat?.slug?.toLowerCase().trim() ||
    resolvedAliasSlug ||
    rawCategorySlug ||
    sanitizeCategorySlug(primaryName);

  let finalSubName = rawSubcategory;
  let finalSubSlug = rawSubcategory ? sanitizeCategorySlug(rawSubcategory) : '';

  if (rawSubcategory && matchedCat) {
    const matchedSub = (matchedCat.subcategories || []).find(
      (s: any) =>
        s.name?.toLowerCase().trim() === rawSubcategory.toLowerCase() ||
        s.slug?.toLowerCase().trim() === finalSubSlug
    );
    if (matchedSub) {
      finalSubName = matchedSub.name;
      finalSubSlug = matchedSub.slug || sanitizeCategorySlug(matchedSub.name);
    } else if (input.strictCatalogMatch) {
      return {
        valid: false,
        error: `Subcategory "${rawSubcategory}" does not belong to category "${matchedCat.name}".`,
        primaryCategory: primaryName,
        primarySlug,
        subcategory: rawSubcategory,
        subcategorySlug: finalSubSlug,
        categories: [],
      };
    }
  }

  const resolvedSecondary: Array<{ id?: number; name: string; slug: string }> = [];
  for (const sec of rawSecondary) {
    const secName = typeof sec === 'string' ? sec.trim() : (sec?.name || '').trim();
    const secSlug =
      typeof sec === 'object' && sec?.slug
        ? sanitizeCategorySlug(sec.slug)
        : sanitizeCategorySlug(secName);
    if (!secName && !secSlug) continue;

    const matchedSec =
      (secSlug && byKey.get(secSlug)) ||
      (secName && byKey.get(secName.toLowerCase())) ||
      null;

    if (input.strictCatalogMatch && !matchedSec) {
      return {
        valid: false,
        error: `Secondary category "${secName || secSlug}" does not exist in the catalog.`,
        primaryCategory: primaryName,
        primarySlug,
        subcategory: finalSubName,
        subcategorySlug: finalSubSlug,
        categories: [],
      };
    }

    resolvedSecondary.push({
      ...(typeof sec === 'object' && sec?.id ? { id: sec.id } : {}),
      name: matchedSec?.name || secName || secSlug,
      slug: matchedSec?.slug?.toLowerCase().trim() || secSlug,
    });
  }

  const normalized = normalizeCategoryAssignments(
    primaryName,
    resolvedSecondary,
    primarySlug,
    finalSubSlug
  );

  return {
    valid: true,
    primaryCategory: normalized.primaryCategory,
    primarySlug: normalized.primarySlug,
    subcategory: finalSubName,
    subcategorySlug: finalSubSlug,
    categories: normalized.categories,
  };
}
