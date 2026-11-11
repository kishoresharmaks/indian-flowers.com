/**
 * Idempotent non-destructive backfill script for RFC 008 (Staff Management & RBAC).
 * Sets missing legacy fields (`role: 'admin'`, `isActive: true`, `tokenVersion: 0`)
 * on existing AdminUser rows without deleting or overwriting existing records.
 *
 * Usage:
 *   node scripts/backfillAdminRoles.js
 *
 * Pre-rollback cleanup reminder (only if rolling back code before RFC 008):
 *   Export staff/disabled rows first, then delete them so pre-RBAC code cannot
 *   treat disabled or staff accounts as admins.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

function loadEnvUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  for (const envFile of ['.env.local', '.env']) {
    const fullPath = path.join(__dirname, '..', envFile);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      const match = content.match(/^MONGODB_URI=(.+)$/m);
      if (match) return match[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  return '';
}

async function run() {
  const uri = loadEnvUri();
  if (!uri) {
    console.error('[Backfill] MONGODB_URI not found in environment or .env files.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  const collection = mongoose.connection.collection('adminusers');

  const roleRes = await collection.updateMany(
    { role: { $exists: false } },
    { $set: { role: 'admin' } }
  );
  const activeRes = await collection.updateMany(
    { isActive: { $exists: false } },
    { $set: { isActive: true } }
  );
  const versionRes = await collection.updateMany(
    { tokenVersion: { $exists: false } },
    { $set: { tokenVersion: 0 } }
  );

  console.log('[Backfill] Completed non-destructive AdminUser backfill:', {
    roleUpdated: roleRes.modifiedCount,
    isActiveUpdated: activeRes.modifiedCount,
    tokenVersionUpdated: versionRes.modifiedCount,
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[Backfill] Error:', err);
  process.exit(1);
});
