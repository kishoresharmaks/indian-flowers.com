/**
 * Standalone Migration Script: sync-disabled-products.mjs
 * 
 * Scans the MongoDB database for any Core Catalog Products that are marked as disabled (isActive: false),
 * and cascades the disabled status to all of their associated State / City SEO Landing Products.
 * 
 * Usage:
 *   node scripts/sync-disabled-products.mjs
 *   node scripts/sync-disabled-products.mjs --dry-run
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Helper: load environment variables from .env files
function loadEnv() {
  const envFiles = ['.env.production.local', '.env.local', '.env.production', '.env'];
  const env = { ...process.env };

  for (const file of envFiles) {
    const fullPath = path.join(rootDir, file);
    if (!fs.existsSync(fullPath)) continue;

    try {
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx <= 0) continue;

        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();

        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        val = val.replace(/\\(\$)/g, '$1');

        if (typeof env[key] === 'undefined' || env[key] === '') {
          env[key] = val;
        }
      }
    } catch {}
  }

  return env;
}

const env = loadEnv();
const isDryRun = process.argv.includes('--dry-run');

async function main() {
  console.log('================================================================');
  console.log('Indian-Flowers.com — Cascade Disabled Status to State Products');
  console.log(`Mode: ${isDryRun ? 'DRY-RUN (No changes applied)' : 'LIVE EXECUTION'}`);
  console.log('================================================================\n');

  const mongoUri = env.MONGODB_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('ERROR: MONGODB_URI environment variable is missing.');
    process.exit(1);
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  const productsCol = db.collection('products');

  // 1. Fetch all Core Products that are currently Disabled (isActive === false)
  const disabledCoreProducts = await productsCol
    .find({
      isSeoLanding: { $ne: true },
      hideFromHome: { $ne: true },
      isActive: false,
    })
    .toArray();

  console.log(`Found ${disabledCoreProducts.length} currently disabled Core Catalog Products.\n`);

  if (disabledCoreProducts.length === 0) {
    console.log('Zero disabled core products found. Checking if any state products need alignment...');
  }

  let totalSeoDisabled = 0;
  const summaryReport = [];

  for (const cp of disabledCoreProducts) {
    const cleanImg = (cp.image || '').trim();
    const cleanSlug = (cp.slug || '').trim().toLowerCase();
    const cleanName = (cp.name || '').trim();

    // Extract product code (e.g. RP04, CG27, VENI03)
    const codeMatch =
      cleanName.match(/\b([A-Za-z]{2,6}\s*[-]?\s*\d{1,4}[A-Za-z]?)\b/) ||
      cleanSlug.match(/\b([A-Za-z]{2,6}\s*[-]?\s*\d{1,4}[A-Za-z]?)\b/);
    const code = codeMatch ? codeMatch[1].replace(/[-\s]/g, '').toLowerCase() : '';

    const orConditions = [];

    // Match criteria
    if (cleanImg) {
      orConditions.push({
        image: new RegExp(`^${cleanImg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      });
    }

    if (code && code.length >= 3) {
      orConditions.push({ name: new RegExp(`\\b${code}\\b`, 'i') });
      orConditions.push({ slug: new RegExp(`\\b${code}\\b`, 'i') });
    }

    if (cleanSlug && cleanSlug.length >= 4) {
      orConditions.push({
        slug: new RegExp(`^${cleanSlug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-`, 'i'),
      });
    }

    if (orConditions.length === 0) continue;

    // Find currently active state products that belong to this disabled core product
    const stateFilter = {
      _id: { $ne: cp._id },
      $or: [{ isSeoLanding: true }, { hideFromHome: true }],
      $and: [{ $or: orConditions }],
      isActive: { $ne: false }, // Only target state products that are still active
    };

    const activeSeoProducts = await productsCol.find(stateFilter).toArray();

    if (activeSeoProducts.length > 0) {
      totalSeoDisabled += activeSeoProducts.length;
      summaryReport.push({
        coreName: cp.name,
        coreSlug: cp.slug,
        code: code ? code.toUpperCase() : 'N/A',
        activeSeoCount: activeSeoProducts.length,
        sampleSeoSlugs: activeSeoProducts.slice(0, 3).map((p) => p.slug),
      });

      if (!isDryRun) {
        await productsCol.updateMany(stateFilter, {
          $set: { isActive: false, updatedAt: new Date() },
        });
      }
    }
  }

  // Print Summary Table
  console.log('----------------------------------------------------------------');
  console.log('SYNCHRONIZATION AUDIT REPORT');
  console.log('----------------------------------------------------------------');
  if (summaryReport.length === 0) {
    console.log('All state SEO products are already synchronized with their core products.');
  } else {
    summaryReport.forEach((item, idx) => {
      console.log(
        `${idx + 1}. [${item.code}] ${item.coreName}`
      );
      console.log(`   Slug: ${item.coreSlug}`);
      console.log(`   Active State Products Found: ${item.activeSeoCount}`);
      console.log(`   Samples: ${item.sampleSeoSlugs.join(', ')}`);
      console.log(`   Action: ${isDryRun ? 'Would Disable' : 'DISABLED'}\n`);
    });
  }

  console.log('----------------------------------------------------------------');
  console.log(`Total Associated State Products Disabled: ${totalSeoDisabled}`);
  console.log('================================================================');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Fatal error during sync:', err);
  process.exit(1);
});
