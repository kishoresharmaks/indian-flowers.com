import mongoose from 'mongoose';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import dns from 'dns';
import { execSync } from 'child_process';
import { BSON, EJSON } from 'bson';

// Configure DNS defaults for Node.js (Windows DNS SRV workaround)
try {
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
  if (process.platform === 'win32') {
    dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
  }
} catch {
  // Ignore DNS config errors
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
    if (srvRecords && srvRecords.length > 0) {
      return uri;
    }
  } catch (dnsErr) {
    console.log(`[Backup DNS] Standard DNS SRV lookup failed (${dnsErr.code || dnsErr.message}). Using HTTPS DNS resolver...`);
  }

  // Fallback to DoH (Google Public DNS over HTTPS)
  try {
    const dohUrl = `https://dns.google/resolve?name=_mongodb._tcp.${hostname}&type=SRV`;
    const res = await fetch(dohUrl);
    const json = await res.json();

    if (json && json.Answer && json.Answer.length > 0) {
      const targetHosts = json.Answer.map((record) => {
        const parts = record.data.trim().split(/\s+/);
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
          if (txtJson && txtJson.Answer && txtJson.Answer.length > 0) {
            for (const ans of txtJson.Answer) {
              if (ans.data) {
                const cleanData = ans.data.replace(/"/g, '');
                const txtParams = new URLSearchParams(cleanData);
                txtParams.forEach((val, key) => {
                  if (!searchParams.has(key)) {
                    searchParams.set(key, val);
                  }
                });
              }
            }
          }
        } catch (txtErr) {
          console.error('[Backup DNS] DoH TXT lookup error:', txtErr.message);
        }

        const unescapedUser = decodeURIComponent(username);
        const unescapedPass = decodeURIComponent(password);
        const targetDb = dbName || 'test';
        const directUri = `mongodb://${encodeURIComponent(unescapedUser)}:${encodeURIComponent(unescapedPass)}@${targetHosts.join(',')}/${targetDb}?${searchParams.toString()}`;
        console.log('[Backup DNS] Successfully resolved direct MongoDB Atlas cluster endpoints via DoH!');
        return directUri;
      }
    }
  } catch (dohErr) {
    console.error('[Backup DNS] HTTPS DNS resolution error:', dohErr.message);
  }

  return uri;
}

async function loadEnv() {
  const envFiles = ['.env.local', '.env.production', '.env'];
  for (const file of envFiles) {
    try {
      const content = await fsp.readFile(file, 'utf-8');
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
  const rawMongoUri = process.env.MONGODB_URI;
  if (!rawMongoUri) {
    console.error('ERROR: MONGODB_URI environment variable is not defined.');
    process.exit(1);
  }

  const mongoUri = await resolveMongoUri(rawMongoUri);

  // Mask URI for safe logging
  const maskedUri = mongoUri.replace(/\/\/[^:]+:[^@]+@/, '//***:***@');
  console.log(`[Backup] Connecting to MongoDB: ${maskedUri}`);

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 30000,
  });

  const db = mongoose.connection.db;
  const dbName = mongoose.connection.name;
  console.log(`[Backup] Successfully connected to database: "${dbName}"`);

  // Timestamp for backup folder
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '-');
  const backupBaseDir = path.resolve(process.cwd(), '..', 'backups');
  const folderName = `mongodb-backup-${dbName}-${dateStr}_${timeStr}`;
  const backupDir = path.join(backupBaseDir, folderName);
  const dumpDir = path.join(backupDir, 'dump', dbName);
  const jsonDir = path.join(backupDir, 'json');

  await fsp.mkdir(dumpDir, { recursive: true });
  await fsp.mkdir(jsonDir, { recursive: true });

  const collections = await db.listCollections().toArray();
  console.log(`[Backup] Found ${collections.length} collections to backup.\n`);

  const summary = {
    database: dbName,
    timestamp: now.toISOString(),
    collections: [],
    totalDocuments: 0,
    totalSizeBytes: 0,
  };

  for (const colInfo of collections) {
    const colName = colInfo.name;
    // Skip system collections
    if (colName.startsWith('system.')) {
      continue;
    }

    console.log(`[Backup] Processing collection: "${colName}"...`);
    const col = db.collection(colName);

    // Get indexes
    let indexes = [];
    try {
      indexes = await col.indexes();
    } catch (err) {
      console.warn(`  [Warning] Could not fetch indexes for "${colName}":`, err.message);
    }

    // Write metadata.json (standard mongodump format)
    const metadata = {
      options: colInfo.options || {},
      indexes: indexes.map((idx) => {
        const { v, ...rest } = idx;
        return {
          v: v || 2,
          ...rest,
        };
      }),
      uuid: colInfo.info?.uuid ? colInfo.info.uuid.toString('hex') : undefined,
      collectionName: colName,
      type: 'collection',
    };
    await fsp.writeFile(
      path.join(dumpDir, `${colName}.metadata.json`),
      JSON.stringify(metadata, null, 2),
      'utf-8'
    );

    // Stream and write documents
    const bsonFilePath = path.join(dumpDir, `${colName}.bson`);
    const jsonFilePath = path.join(jsonDir, `${colName}.json`);

    const bsonStream = fs.createWriteStream(bsonFilePath);
    const jsonStream = fs.createWriteStream(jsonFilePath, { encoding: 'utf-8' });

    jsonStream.write('[\n');

    let docCount = 0;
    let colSizeBytes = 0;
    const cursor = col.find({}, { raw: false }).batchSize(500);

    let isFirst = true;
    for await (const doc of cursor) {
      // Serialize to BSON
      const bsonBuf = BSON.serialize(doc);
      bsonStream.write(bsonBuf);
      colSizeBytes += bsonBuf.length;

      // Write EJSON (Extended JSON preserves Mongo types like ObjectId, Date, etc.)
      const ejsonStr = EJSON.stringify(doc);
      if (!isFirst) {
        jsonStream.write(',\n');
      } else {
        isFirst = false;
      }
      jsonStream.write('  ' + ejsonStr);

      docCount++;
      if (docCount % 500 === 0) {
        process.stdout.write(`  ... ${docCount} documents written\r`);
      }
    }

    jsonStream.write('\n]\n');

    // Close streams
    await new Promise((resolve, reject) => {
      bsonStream.end((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    await new Promise((resolve, reject) => {
      jsonStream.end((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    console.log(`  -> Finished "${colName}": ${docCount} documents (${(colSizeBytes / 1024).toFixed(2)} KB)`);

    summary.collections.push({
      name: colName,
      count: docCount,
      bsonSizeBytes: colSizeBytes,
      indexesCount: indexes.length,
    });
    summary.totalDocuments += docCount;
    summary.totalSizeBytes += colSizeBytes;
  }

  // Write summary manifest
  await fsp.writeFile(
    path.join(backupDir, 'backup-manifest.json'),
    JSON.stringify(summary, null, 2),
    'utf-8'
  );

  console.log(`\n======================================================`);
  console.log(`[Backup Complete]`);
  console.log(`Database: ${dbName}`);
  console.log(`Total Collections: ${summary.collections.length}`);
  console.log(`Total Documents: ${summary.totalDocuments}`);
  console.log(`Total Raw BSON Size: ${(summary.totalSizeBytes / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`Backup Location: ${backupDir}`);
  console.log(` - mongodump format (BSON + metadata.json): ${dumpDir}`);
  console.log(` - Extended JSON format (.json): ${jsonDir}`);
  console.log(` - Manifest: ${path.join(backupDir, 'backup-manifest.json')}`);
  console.log(`======================================================\n`);

  await mongoose.disconnect();
  console.log('[Backup] Disconnected from MongoDB.');

  // Create Zip Archive
  const zipPath = path.join(backupBaseDir, `${folderName}.zip`);
  const latestZipPath = path.join(backupBaseDir, `mongodb-backup-latest.zip`);
  console.log(`[Backup] Compressing into zip archive: ${zipPath}...`);
  try {
    if (process.platform === 'win32') {
      execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${backupDir}\\*' -DestinationPath '${zipPath}' -Force"`);
      // Also copy to latest
      execSync(`powershell -NoProfile -Command "Copy-Item -Path '${zipPath}' -Destination '${latestZipPath}' -Force"`);
    } else {
      execSync(`zip -r "${zipPath}" .`, { cwd: backupDir });
      execSync(`cp "${zipPath}" "${latestZipPath}"`);
    }
    const zipStat = await fsp.stat(zipPath);
    console.log(`[Backup] Zip archive created successfully: ${(zipStat.size / (1024 * 1024)).toFixed(2)} MB`);
    console.log(`[Backup] Latest pointer updated: ${latestZipPath}`);
  } catch (zipErr) {
    console.warn('[Backup] Note: Zip compression encountered an issue:', zipErr.message);
  }
}

run().catch((err) => {
  console.error('[Backup Error]:', err);
  process.exit(1);
});
