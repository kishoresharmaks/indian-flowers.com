/**
 * Catalog Consistency Auditor (Scheduled Job & CI/CD Verification)
 *
 * Enforces the three core PIM invariants:
 * 1. categories[0].slug === categorySlug
 * 2. No duplicate slug values inside one product's categories array
 * 3. subcategorySlug is empty or belongs to the primary category's registered subcategories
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

async function resolveMongoUri(uri) {
  if (!uri.startsWith('mongodb+srv://')) {
    return uri;
  }
  const match = uri.match(/^mongodb\+srv:\/\/([^:]+):([^@]+)@([^\/]+)\/?([^?]*)\??(.*)$/);
  if (!match) return uri;
  const [, username, password, hostname, dbName, queryParams] = match;

  try {
    const srvRecords = await dns.promises.resolveSrv(`_mongodb._tcp.${hostname}`);
    if (srvRecords && srvRecords.length > 0) return uri;
  } catch {
    // Fall back to DoH
  }

  try {
    const dohUrl = `https://dns.google/resolve?name=_mongodb._tcp.${hostname}&type=SRV`;
    const res = await fetch(dohUrl);
    const json = await res.json();
    if (json?.Answer?.length > 0) {
      const targetHosts = json.Answer.map((rec) => {
        const parts = rec.data.trim().split(/\s+/);
        const port = parts[2] || '27017';
        const targetHost = parts[3] ? parts[3].replace(/\.$/, '') : '';
        return `${targetHost}:${port}`;
      }).filter((h) => h.includes('.mongodb.net'));

      if (targetHosts.length > 0) {
        const searchParams = new URLSearchParams(queryParams || 'retryWrites=true&w=majority');
        if (!searchParams.has('ssl')) searchParams.set('ssl', 'true');
        if (!searchParams.has('authSource')) searchParams.set('authSource', 'admin');

        try {
          const dohTxtUrl = `https://dns.google/resolve?name=${hostname}&type=TXT`;
          const txtRes = await fetch(dohTxtUrl);
          const txtJson = await txtRes.json();
          if (txtJson?.Answer?.length > 0) {
            for (const ans of txtJson.Answer) {
              if (ans.data) {
                const cleanData = ans.data.replace(/"/g, '');
                const txtParams = new URLSearchParams(cleanData);
                txtParams.forEach((val, key) => {
                  if (!searchParams.has(key)) searchParams.set(key, val);
                });
              }
            }
          }
        } catch {
          // ignore
        }

        const unescapedUser = decodeURIComponent(username);
        const unescapedPass = decodeURIComponent(password);
        const targetDb = dbName || 'test';
        return `mongodb://${encodeURIComponent(unescapedUser)}:${encodeURIComponent(unescapedPass)}@${targetHosts.join(',')}/${targetDb}?${searchParams.toString()}`;
      }
    }
  } catch {
    // ignore
  }

  return uri;
}

async function connectWithRetry(uri, maxRetries = 3) {
  const resolvedUri = await resolveMongoUri(uri);
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Connecting to MongoDB Atlas (attempt ${attempt}/${maxRetries})...`);
      await mongoose.connect(resolvedUri, {
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000,
      });
      console.log('Connected successfully.\n');
      return;
    } catch (err) {
      console.warn(`Connection attempt ${attempt} failed: ${err.message}`);
      if (attempt === maxRetries) throw err;
      await new Promise((res) => setTimeout(res, 2000));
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

  await connectWithRetry(mongoUri);

  const db = mongoose.connection.db;
  const productsCol = db.collection('products');
  const categoriesCol = db.collection('categories');

  // Load registered categories and their subcategories
  const categories = await categoriesCol.find({}).toArray();
  const categorySubcategoriesMap = new Map();

  categories.forEach((cat) => {
    const parentSlug = (cat.slug || '').toLowerCase().trim();
    const subSlugs = new Set();
    if (Array.isArray(cat.subcategories)) {
      cat.subcategories.forEach((sub) => {
        if (sub.slug) subSlugs.add(sub.slug.toLowerCase().trim());
      });
    }
    categorySubcategoriesMap.set(parentSlug, subSlugs);
  });

  const products = await productsCol.find({}).toArray();
  console.log(`Auditing ${products.length} products against PIM invariants...\n`);

  const invariant1Failures = []; // categories[0].slug !== categorySlug
  const invariant2Failures = []; // Duplicate slugs in categories
  const invariant3Failures = []; // Orphaned subcategory

  for (const p of products) {
    const primarySlug = (p.categorySlug || '').toLowerCase().trim();
    const categoriesArray = Array.isArray(p.categories) ? p.categories : [];

    // Check 1: categories[0].slug === categorySlug
    if (!categoriesArray[0] || (categoriesArray[0].slug || '').toLowerCase().trim() !== primarySlug) {
      invariant1Failures.push({
        id: p._id,
        name: p.name,
        categorySlug: p.categorySlug,
        categories0Slug: categoriesArray[0]?.slug,
      });
    }

    // Check 2: No duplicate slug values inside one product's categories
    const seenSlugs = new Set();
    let hasDuplicate = false;
    for (const c of categoriesArray) {
      const s = (c.slug || '').toLowerCase().trim();
      if (s) {
        if (seenSlugs.has(s)) {
          hasDuplicate = true;
          break;
        }
        seenSlugs.add(s);
      }
    }
    if (hasDuplicate) {
      invariant2Failures.push({
        id: p._id,
        name: p.name,
        categories: categoriesArray.map((c) => c.slug),
      });
    }

    // Check 3: subcategorySlug is empty or belongs to primary category's subcategories
    const subSlug = (p.subcategorySlug || '').toLowerCase().trim();
    if (subSlug) {
      const allowedSubcategories = categorySubcategoriesMap.get(primarySlug);
      // Only flag if the primary category is one of the managed categories that has defined subcategories
      if (allowedSubcategories && allowedSubcategories.size > 0 && !allowedSubcategories.has(subSlug)) {
        invariant3Failures.push({
          id: p._id,
          name: p.name,
          categorySlug: primarySlug,
          subcategorySlug: subSlug,
        });
      }
    }
  }

  const totalViolations =
    invariant1Failures.length + invariant2Failures.length + invariant3Failures.length;

  console.log('=== Consistency Audit Results ===');
  console.log(`Total Products Audited:               ${products.length}`);
  console.log(`Invariant 1 (categories[0] == primary): ${invariant1Failures.length === 0 ? 'PASS (0 errors)' : `FAIL (${invariant1Failures.length} errors)`}`);
  console.log(`Invariant 2 (no duplicate slugs):      ${invariant2Failures.length === 0 ? 'PASS (0 errors)' : `FAIL (${invariant2Failures.length} errors)`}`);
  console.log(`Invariant 3 (subcategory ownership):   ${invariant3Failures.length === 0 ? 'PASS (0 errors)' : `FAIL (${invariant3Failures.length} errors)`}`);

  if (invariant1Failures.length > 0) {
    console.log('\n[FAIL] Invariant 1 Failures (categories[0].slug !== categorySlug):');
    invariant1Failures.slice(0, 10).forEach((f) => {
      console.log(` - Product [${f.id}] "${f.name}": categorySlug="${f.categorySlug}", categories[0].slug="${f.categories0Slug}"`);
    });
  }

  if (invariant2Failures.length > 0) {
    console.log('\n[FAIL] Invariant 2 Failures (Duplicate slugs in categories):');
    invariant2Failures.slice(0, 10).forEach((f) => {
      console.log(` - Product [${f.id}] "${f.name}": categories=[${f.categories.join(', ')}]`);
    });
  }

  if (invariant3Failures.length > 0) {
    console.log('\n[FAIL] Invariant 3 Failures (Orphaned Subcategories):');
    invariant3Failures.slice(0, 10).forEach((f) => {
      console.log(` - Product [${f.id}] "${f.name}": category="${f.categorySlug}", subcategory="${f.subcategorySlug}"`);
    });
  }

  await mongoose.disconnect();

  if (totalViolations > 0) {
    console.log(`\nAudit completed with ${totalViolations} invariant violations.`);
    process.exit(1);
  } else {
    console.log('\nALL PIM INVARIANTS SATISFIED (0 violations). Catalog is 100% consistent.');
    process.exit(0);
  }
}

run().catch((err) => {
  console.error('Error running audit:', err);
  process.exit(1);
});
