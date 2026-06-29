/**
 * import-dataschema.js
 * -------------------------------------------------------------------------
 * Imports the richer dataset in ../../dataschema (users, competitors, alerts,
 * watchlists) into MongoDB.
 *
 * NON-DESTRUCTIVE: upserts each document by its original _id, so existing
 * documents are updated in place and nothing is deleted. Cross-collection
 * references (ownerUserId, userId, competitorId) and original timestamps are
 * preserved. Safe to re-run (idempotent).
 *
 * Usage (from backend/):  node scripts/import-dataschema.js
 * Requires MONGO_URI in backend/.env
 * -------------------------------------------------------------------------
 */
import dotenv from 'dotenv';
dotenv.config();
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

import User from '../models/User.js';
import Competitor from '../models/Competitor.js';
import Alert from '../models/Alert.js';
import Watchlist from '../models/Watchlist.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaDir = path.resolve(__dirname, '../../dataschema');

const PLACEHOLDER_HASH = 'PLACEHOLDERhashDoNotUseReplaceOnImport';

function load(name) {
  const file = path.join(schemaDir, name);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Upsert by _id, one doc at a time, preserving the source timestamps
// (timestamps:false stops Mongoose from overwriting createdAt/updatedAt).
async function upsertAll(Model, docs) {
  let upserted = 0;
  for (const doc of docs) {
    const { _id, ...rest } = doc;
    // On upsert, the filter's _id is used for the inserted doc automatically,
    // so it preserves the source ObjectId without needing $setOnInsert.
    await Model.updateOne(
      { _id },
      { $set: rest },
      { upsert: true, timestamps: false }
    );
    upserted++;
  }
  return upserted;
}

async function main() {
  if (!process.env.MONGO_URI) {
    console.error('✗ MONGO_URI not set in backend/.env');
    process.exit(1);
  }

  console.log('Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  console.log('✓ Connected\n');

  const users = load('users.json');
  const competitors = load('competitors.json');
  const alertsRaw = load('alerts.json');
  const watchlists = load('watchlists.json');

  // Keep the legacy `competitor` (name) field in sync for older UI/seed code.
  const alerts = alertsRaw.map(a => ({ ...a, competitor: a.competitor || a.competitorName }));

  const placeholderPwUsers = users.filter(
    u => typeof u.passwordHash === 'string' && u.passwordHash.includes(PLACEHOLDER_HASH)
  );

  console.log('Importing (non-destructive upsert by _id)...');
  const uUsers = await upsertAll(User, users);
  console.log(`  ✓ users:        ${uUsers}`);
  const uComps = await upsertAll(Competitor, competitors);
  console.log(`  ✓ competitors:  ${uComps}`);
  const uAlerts = await upsertAll(Alert, alerts);
  console.log(`  ✓ alerts:       ${uAlerts}`);
  const uWatch = await upsertAll(Watchlist, watchlists);
  console.log(`  ✓ watchlists:   ${uWatch}`);

  console.log('\nCollection counts now in DB:');
  console.log(`  users:        ${await User.countDocuments()}`);
  console.log(`  competitors:  ${await Competitor.countDocuments()}`);
  console.log(`  alerts:       ${await Alert.countDocuments()}`);
  console.log(`  watchlists:   ${await Watchlist.countDocuments()}`);

  if (placeholderPwUsers.length > 0) {
    console.log(
      `\n⚠ ${placeholderPwUsers.length} imported user(s) have a PLACEHOLDER password hash ` +
      `and cannot log in until a real password is set (e.g. via /api/auth/register or a reset). ` +
      `Affected emails: ${placeholderPwUsers.map(u => u.email).join(', ')}`
    );
  }

  await mongoose.disconnect();
  console.log('\n✓ Import complete.');
}

main().catch(async (err) => {
  console.error('✗ Import error:', err.message);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
