import { config } from 'dotenv';
import { resolve } from 'path';
import dns from 'dns';
import mongoose from 'mongoose';

try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {
  // ignore
}

config({ path: resolve(process.cwd(), '.env') });
const MONGODB_URI = process.env.MONGODB_URI || '';
const BACKUP_MONGODB_URI = process.env.BACKUP_MONGODB_URI || '';

async function migrateDb(uri: string, name: string) {
  if (!uri) {
    console.log(`[${name}] No URI provided, skipping.`);
    return;
  }
  console.log(`[${name}] Connecting...`);
  try {
    const conn = await mongoose.createConnection(uri).asPromise();
    const db = conn.db;
    if (!db) {
      console.error(`[${name}] Database connection failed.`);
      await conn.close();
      return;
    }

    const carsCol = db.collection('cars');
    const totalCars = await carsCol.countDocuments();
    console.log(`[${name}] Total cars found: ${totalCars}`);

    const result = await carsCol.updateMany(
      {
        $or: [
          { carburant: { $exists: false } },
          { carburant: null },
          { carburant: '' },
        ],
      },
      {
        $set: { carburant: 'Essance' },
      },
    );

    console.log(`[${name}] Cars updated to 'Essance': ${result.modifiedCount}`);

    // Verify
    const sampleCars = await carsCol.find({}).project({ matricule: 1, brand: 1, model: 1, carburant: 1 }).limit(5).toArray();
    console.log(`[${name}] Sample cars:`, sampleCars);

    await conn.close();
  } catch (err) {
    console.error(`[${name}] Migration error:`, err);
  }
}

async function main() {
  console.log('--- MIGRATING CARBURANT FOR ALL CARS ---');
  await migrateDb(MONGODB_URI, 'PRIMARY_DB');
  if (BACKUP_MONGODB_URI && BACKUP_MONGODB_URI !== MONGODB_URI) {
    await migrateDb(BACKUP_MONGODB_URI, 'BACKUP_DB');
  }
  console.log('--- MIGRATION COMPLETED ---');
}

main().catch(console.error);

