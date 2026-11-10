import connectToDatabase from '@/lib/db';
import Category from '@/models/Category';

let slugCache: {
  map: Map<string, string>;
  expiresAt: number;
} | null = null;

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function invalidateCategorySlugCache(): void {
  slugCache = null;
}

export async function resolveCategorySlug(requestedSlug: string): Promise<string> {
  const cleanRequested = (requestedSlug || '').toLowerCase().trim();
  if (!cleanRequested) return '';

  const now = Date.now();
  if (!slugCache || now > slugCache.expiresAt) {
    try {
      await connectToDatabase();
      const categories = await Category.find({}, 'slug legacySlugs').lean();
      const newMap = new Map<string, string>();
      for (const cat of categories) {
        const canonical = (cat.slug || '').toLowerCase().trim();
        if (canonical) {
          newMap.set(canonical, canonical);
          if (Array.isArray(cat.legacySlugs)) {
            for (const alias of cat.legacySlugs) {
              const cleanAlias = (alias || '').toLowerCase().trim();
              if (cleanAlias) {
                newMap.set(cleanAlias, canonical);
              }
            }
          }
        }
      }
      slugCache = { map: newMap, expiresAt: now + CACHE_TTL_MS };
    } catch (err) {
      console.error('Failed to load category slug cache:', err);
      return cleanRequested;
    }
  }

  return slugCache.map.get(cleanRequested) || cleanRequested;
}
