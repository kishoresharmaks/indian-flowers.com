export interface CategoryInput {
  id?: number;
  name: string;
  slug?: string;
}

export const MAX_CATEGORIES_PER_PRODUCT = 4;

export function validateCategoryCap(count: number): { valid: boolean; error?: string } {
  if (count > MAX_CATEGORIES_PER_PRODUCT) {
    return {
      valid: false,
      error: `This product has ${count} categories; the maximum is ${MAX_CATEGORIES_PER_PRODUCT}. Remove one to save.`,
    };
  }
  return { valid: true };
}

export function sanitizeCategorySlug(nameOrSlug: string): string {
  return nameOrSlug
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeCategoryAssignments(
  primaryName?: string,
  secondaryCategories?: (CategoryInput | string)[],
  explicitPrimarySlug?: string,
  subcategorySlug?: string
): { primaryCategory: string; primarySlug: string; categories: { id?: number; name: string; slug: string }[] } {
  const cleanPrimaryName = (primaryName || '').trim();
  const cleanPrimarySlug = explicitPrimarySlug 
    ? explicitPrimarySlug.trim().toLowerCase() 
    : sanitizeCategorySlug(cleanPrimaryName);
  
  const cleanSubSlug = subcategorySlug ? subcategorySlug.trim().toLowerCase() : '';

  const categoryMap = new Map<string, { id?: number; name: string; slug: string }>();

  // 1. Primary Category is always at index 0 (if present)
  if (cleanPrimarySlug) {
    let existingId: number | undefined = undefined;
    if (Array.isArray(secondaryCategories) && secondaryCategories.length > 0) {
      const first = secondaryCategories[0];
      if (typeof first === 'object' && first?.id) {
        existingId = first.id;
      }
    }
    categoryMap.set(cleanPrimarySlug, {
      name: cleanPrimaryName || cleanPrimarySlug,
      slug: cleanPrimarySlug,
      ...(existingId ? { id: existingId } : {}),
    });
  }

  // 2. Append Secondary Parent Categories (deduplicating and filtering subcategory)
  if (Array.isArray(secondaryCategories)) {
    for (const item of secondaryCategories) {
      const rawName = typeof item === 'string' ? item : item?.name;
      if (!rawName || !rawName.trim()) continue;
      
      const cleanName = rawName.trim();
      const cleanSlug = typeof item === 'object' && item.slug
        ? item.slug.toLowerCase().trim()
        : sanitizeCategorySlug(cleanName);

      if (!cleanSlug) continue;
      // Filter out primary category collision and subcategory pollution
      if (cleanSlug === cleanPrimarySlug) continue;
      if (cleanSubSlug && cleanSlug === cleanSubSlug) continue;

      if (!categoryMap.has(cleanSlug)) {
        categoryMap.set(cleanSlug, {
          name: cleanName,
          slug: cleanSlug,
          ...(typeof item === 'object' && item.id ? { id: item.id } : {}),
        });
      }
    }
  }

  // Enforce max 4 categories total (1 primary + max 3 secondaries)
  const allCategories = Array.from(categoryMap.values()).slice(0, MAX_CATEGORIES_PER_PRODUCT);

  return {
    primaryCategory: cleanPrimaryName,
    primarySlug: cleanPrimarySlug,
    categories: allCategories,
  };
}
