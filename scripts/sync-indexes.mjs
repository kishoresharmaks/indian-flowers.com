/**
 * Index Synchronization Script for Phase 1
 * Ensures compound multikey indexes for secondary category sorting exist on MongoDB Atlas:
 * - { 'categories.slug': 1, price: 1, _id: 1 }
 * - { 'categories.slug': 1, price: -1, _id: -1 }
 * - { 'categories.slug': 1, name: 1, _id: 1 }
 * And on Category:
 * - { legacySlugs: 1 } (sparse)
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

  console.log('--- Current Product Indexes ---');
  const existingProductIndexes = await productsCol.indexes();
  existingProductIndexes.forEach((idx) => {
    console.log(` - ${idx.name}: ${JSON.stringify(idx.key)}`);
  });

  console.log('\n--- Creating Compound Multikey Indexes on Products ---');
  await productsCol.createIndex(
    { 'categories.slug': 1, price: 1, _id: 1 },
    { name: 'categories.slug_1_price_1__id_1' }
  );
  console.log('Created index: categories.slug_1_price_1__id_1');

  await productsCol.createIndex(
    { 'categories.slug': 1, price: -1, _id: -1 },
    { name: 'categories.slug_1_price_-1__id_-1' }
  );
  console.log('Created index: categories.slug_1_price_-1__id_-1');

  await productsCol.createIndex(
    { 'categories.slug': 1, name: 1, _id: 1 },
    { name: 'categories.slug_1_name_1__id_1' }
  );
  console.log('Created index: categories.slug_1_name_1__id_1');

  console.log('\n--- Creating Legacy Slugs Index on Categories ---');
  await categoriesCol.createIndex(
    { legacySlugs: 1 },
    { name: 'legacySlugs_1', sparse: true }
  );
  console.log('Created index: legacySlugs_1');

  console.log('\n--- Verification: Updated Product Indexes ---');
  const updatedProductIndexes = await productsCol.indexes();
  updatedProductIndexes.forEach((idx) => {
    console.log(` - ${idx.name}: ${JSON.stringify(idx.key)}`);
  });

  console.log('\nAll Phase 1 compound multikey indexes successfully synchronized and verified on Atlas.');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Error running index sync:', err);
  process.exit(1);
});
