/**
 * Phase 2 Migration Script: Backfill & Normalize Product Categories
 *
 * Invariants:
 * 1. categorySlug is NEVER rewritten automatically (preserves SEO, URLs, and breadcrumbs).
 * 2. Reports every product whose categorySlug is not a canonical Category.slug for manual review.
 * 3. Ensures categories[0] strictly mirrors { name: product.category, slug: product.categorySlug }.
 * 4. Normalizes and deduplicates secondary categories in categories.slice(1).
 */

import mongoose from 'mongoose';
import fs from 'fs/promises';
import dns from 'dns';

try {
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch {
  // Ignore
}

async function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    try {
      const content = await fs.readFile(file, 'utf-8');
      content.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx > 0) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      });
    } catch {
      // Continue to next env file
    }
  }
}

async function run() {
  await loadEnv();
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is not defined in .env.local');
    process.exit(1);
  }

  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(mongoUri);
  console.log('Connected successfully.\n');

  const db = mongoose.connection.db;
  const productsCol = db.collection('products');
  const categoriesCol = db.collection('categories');

  // 1. Load all registered categories
  const categories = await categoriesCol.find({}).toArray();
  const canonicalCategoriesMap = new Map();
  const legacyAliasMap = new Map();

  categories.forEach((cat) => {
    if (cat.slug) {
      canonicalCategoriesMap.set(cat.slug.toLowerCase(), cat.name);
    }
    if (Array.isArray(cat.legacySlugs)) {
      cat.legacySlugs.forEach((alias) => {
        if (alias) {
          legacyAliasMap.set(alias.toLowerCase(), cat.slug.toLowerCase());
        }
      });
    }
  });

  console.log(`Loaded ${canonicalCategoriesMap.size} canonical categories from database.`);

  // 2. Fetch all products
  const products = await productsCol.find({}).toArray();
  console.log(`Scanning ${products.length} products...\n`);

  const nonCanonicalPrimaryList = [];
  let updatedCount = 0;
  let alreadyNormalizedCount = 0;

  for (const product of products) {
    const primarySlug = (product.categorySlug || '').toLowerCase().trim();
    const primaryName = product.category || 'General';

    // Check if categorySlug is a canonical Category.slug
    if (primarySlug && !canonicalCategoriesMap.has(primarySlug)) {
      nonCanonicalPrimaryList.push({
        id: product._id,
        name: product.name,
        slug: product.slug,
        category: primaryName,
        categorySlug: primarySlug,
      });
    }

    // Determine normalized categories array
    const rawCategories = Array.isArray(product.categories) ? product.categories : [];
    const normalizedCategories = [];

    // Ensure categories[0] is strictly the primary category
    normalizedCategories.push({
      name: primaryName,
      slug: primarySlug || 'general',
      ...(rawCategories[0]?.id ? { id: rawCategories[0].id } : {}),
    });

    // Process secondary categories (slice(1))
    const seenSlugs = new Set([primarySlug || 'general']);
    const subSlug = (product.subcategorySlug || '').toLowerCase().trim();
    if (subSlug) seenSlugs.add(subSlug);

    for (let i = 1; i < rawCategories.length; i++) {
      const entry = rawCategories[i];
      if (!entry || !entry.name) continue;

      let secSlug = (entry.slug || '').toLowerCase().trim();
      // Map alias to canonical slug if registered
      if (legacyAliasMap.has(secSlug)) {
        secSlug = legacyAliasMap.get(secSlug);
      }

      if (secSlug && !seenSlugs.has(secSlug)) {
        seenSlugs.add(secSlug);
        normalizedCategories.push({
          name: entry.name,
          slug: secSlug,
          ...(entry.id ? { id: entry.id } : {}),
        });
      }
    }

    // Check if update is needed
    const needsUpdate =
      !Array.isArray(product.categories) ||
      product.categories.length !== normalizedCategories.length ||
      product.categories.some(
        (c, idx) =>
          !normalizedCategories[idx] ||
          c.slug !== normalizedCategories[idx].slug ||
          c.name !== normalizedCategories[idx].name
      );

    if (needsUpdate) {
      await productsCol.updateOne(
        { _id: product._id },
        {
          $set: {
            categories: normalizedCategories,
            parentCategorySlug: primarySlug || 'general',
          },
        }
      );
      updatedCount++;
    } else {
      alreadyNormalizedCount++;
    }
  }

  console.log('=== Migration Summary ===');
  console.log(`Total Products Scanned: ${products.length}`);
  console.log(`Already Normalized:     ${alreadyNormalizedCount}`);
  console.log(`Updated / Backfilled:   ${updatedCount}`);
  console.log(`Non-Canonical Primary Slugs: ${nonCanonicalPrimaryList.length}`);

  if (nonCanonicalPrimaryList.length > 0) {
    console.log('\n--- Products with Non-Canonical Primary categorySlug (Manual Review Required) ---');
    nonCanonicalPrimaryList.slice(0, 20).forEach((p) => {
      console.log(` - [${p.id}] "${p.name}" (slug: ${p.slug}) -> category: "${p.category}", categorySlug: "${p.categorySlug}"`);
    });
    if (nonCanonicalPrimaryList.length > 20) {
      console.log(` ... and ${nonCanonicalPrimaryList.length - 20} more.`);
    }
    console.log('\nNOTE: As per the invariant, categorySlug is NEVER automatically rewritten to protect SEO and breadcrumbs.');
  }

  console.log('\nPhase 2 category migration completed successfully.');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Error running migration:', err);
  process.exit(1);
});
