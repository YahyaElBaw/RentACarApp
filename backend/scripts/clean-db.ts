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

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI must be configured in .env');
}

async function cleanDatabase() {
  console.log('====================================================');
  console.log('🧹 STARTING DATABASE CLEANUP & DEDUPLICATION');
  console.log('====================================================');

  const conn = await mongoose.createConnection(MONGODB_URI).asPromise();
  console.log('Connected to MongoDB successfully.\n');

  const db = conn.db;
  if (!db) throw new Error('Database connection failed');

  // 1. Clean vidanges: flatten nested car objects to pure ObjectId
  console.log('[1/6] Cleaning vidanges collection...');
  const vidangesCol = db.collection('vidanges');
  const allVidanges = await vidangesCol.find({}).toArray();
  let vidangesCleaned = 0;
  for (const v of allVidanges) {
    if (v.car && typeof v.car === 'object' && v.car._id) {
      const carId = new mongoose.Types.ObjectId(v.car._id.toString());
      await vidangesCol.updateOne({ _id: v._id }, { $set: { car: carId } });
      vidangesCleaned++;
    }
  }
  console.log(`  -> Cleaned ${vidangesCleaned}/${allVidanges.length} vidanges with embedded car objects.`);

  // 2. Clean depenses: flatten nested car objects to pure ObjectId
  console.log('[2/6] Cleaning depenses collection...');
  const depensesCol = db.collection('depenses');
  const allDepenses = await depensesCol.find({}).toArray();
  let depensesCleaned = 0;
  for (const d of allDepenses) {
    if (d.car && typeof d.car === 'object' && d.car._id) {
      const carId = new mongoose.Types.ObjectId(d.car._id.toString());
      await depensesCol.updateOne({ _id: d._id }, { $set: { car: carId } });
      depensesCleaned++;
    }
  }
  console.log(`  -> Cleaned ${depensesCleaned}/${allDepenses.length} depenses with embedded car objects.`);

  // 3. Clean visites: flatten nested car objects to pure ObjectId
  console.log('[3/6] Cleaning visites collection...');
  const visitesCol = db.collection('visites');
  const allVisites = await visitesCol.find({}).toArray();
  let visitesCleaned = 0;
  for (const vi of allVisites) {
    if (vi.car && typeof vi.car === 'object' && vi.car._id) {
      const carId = new mongoose.Types.ObjectId(vi.car._id.toString());
      await visitesCol.updateOne({ _id: vi._id }, { $set: { car: carId } });
      visitesCleaned++;
    }
  }
  console.log(`  -> Cleaned ${visitesCleaned}/${allVisites.length} visites with embedded car objects.`);

  // 4. Clean reservations: flatten nested car objects to pure ObjectId
  console.log('[4/6] Cleaning reservations collection...');
  const reservationsCol = db.collection('reservations');
  const allReservations = await reservationsCol.find({}).toArray();
  let reservationsCleaned = 0;
  for (const r of allReservations) {
    if (r.car && typeof r.car === 'object' && r.car._id) {
      const carId = new mongoose.Types.ObjectId(r.car._id.toString());
      await reservationsCol.updateOne({ _id: r._id }, { $set: { car: carId } });
      reservationsCleaned++;
    }
  }
  console.log(`  -> Cleaned ${reservationsCleaned}/${allReservations.length} reservations with embedded car objects.`);

  // 5. Clean contrats: flatten nested car objects to pure ObjectId
  console.log('[5/6] Cleaning contrats collection...');
  const contratsCol = db.collection('contrats');
  const allContrats = await contratsCol.find({}).toArray();
  let contratsCleaned = 0;
  for (const c of allContrats) {
    if (c.car && typeof c.car === 'object' && c.car._id) {
      const carId = new mongoose.Types.ObjectId(c.car._id.toString());
      await contratsCol.updateOne({ _id: c._id }, { $set: { car: carId } });
      contratsCleaned++;
    }
  }
  console.log(`  -> Cleaned ${contratsCleaned}/${allContrats.length} contrats with embedded car objects.`);

  // 6. Clean cars: Deduplicate documents & sanitize array relations
  console.log('[6/6] Cleaning cars collection (deduplicating documents & relation arrays)...');
  const carsCol = db.collection('cars');
  const allCars = await carsCol.find({}).toArray();
  let carsCleaned = 0;

  for (const car of allCars) {
    let modified = false;
    const updateFields: any = {};

    // Deduplicate documents: preserve latest unique per type
    if (car.documents && Array.isArray(car.documents) && car.documents.length > 0) {
      const docMap = new Map<string, any>();
      for (const d of car.documents) {
        if (d?.type && d?.url) {
          docMap.set(d.type, d);
        }
      }
      const uniqueDocs = Array.from(docMap.values());
      if (uniqueDocs.length !== car.documents.length) {
        updateFields.documents = uniqueDocs;
        modified = true;
      }
    }

    // Sanitize vidanges array to pure ObjectIds
    if (car.vidanges && Array.isArray(car.vidanges)) {
      const cleanVidanges = car.vidanges
        .map((v: any) => (typeof v === 'object' && v?._id ? v._id : v))
        .filter((id: any) => mongoose.Types.ObjectId.isValid(id))
        .map((id: any) => new mongoose.Types.ObjectId(id.toString()));
      // deduplicate
      const uniqueIds = Array.from(new Set(cleanVidanges.map((id: any) => id.toString()))).map(id => new mongoose.Types.ObjectId(id));
      if (uniqueIds.length !== car.vidanges.length) {
        updateFields.vidanges = uniqueIds;
        modified = true;
      }
    }

    // Sanitize depenses array to pure ObjectIds
    if (car.depenses && Array.isArray(car.depenses)) {
      const cleanDepenses = car.depenses
        .map((d: any) => (typeof d === 'object' && d?._id ? d._id : d))
        .filter((id: any) => mongoose.Types.ObjectId.isValid(id))
        .map((id: any) => new mongoose.Types.ObjectId(id.toString()));
      const uniqueIds = Array.from(new Set(cleanDepenses.map((id: any) => id.toString()))).map(id => new mongoose.Types.ObjectId(id));
      if (uniqueIds.length !== car.depenses.length) {
        updateFields.depenses = uniqueIds;
        modified = true;
      }
    }

    // Sanitize reservations array to pure ObjectIds
    if (car.reservations && Array.isArray(car.reservations)) {
      const cleanRes = car.reservations
        .map((r: any) => (typeof r === 'object' && r?._id ? r._id : r))
        .filter((id: any) => mongoose.Types.ObjectId.isValid(id))
        .map((id: any) => new mongoose.Types.ObjectId(id.toString()));
      const uniqueIds = Array.from(new Set(cleanRes.map((id: any) => id.toString()))).map(id => new mongoose.Types.ObjectId(id));
      if (uniqueIds.length !== car.reservations.length) {
        updateFields.reservations = uniqueIds;
        modified = true;
      }
    }

    // Sanitize visites array to pure ObjectIds
    if (car.visites && Array.isArray(car.visites)) {
      const cleanVis = car.visites
        .map((vi: any) => (typeof vi === 'object' && vi?._id ? vi._id : vi))
        .filter((id: any) => mongoose.Types.ObjectId.isValid(id))
        .map((id: any) => new mongoose.Types.ObjectId(id.toString()));
      const uniqueIds = Array.from(new Set(cleanVis.map((id: any) => id.toString()))).map(id => new mongoose.Types.ObjectId(id));
      if (uniqueIds.length !== car.visites.length) {
        updateFields.visites = uniqueIds;
        modified = true;
      }
    }

    if (modified) {
      await carsCol.updateOne({ _id: car._id }, { $set: updateFields });
      carsCleaned++;
    }
  }

  console.log(`  -> Cleaned ${carsCleaned}/${allCars.length} cars with duplicated documents or bloated relations.`);

  console.log('\n====================================================');
  console.log('✨ DATABASE CLEANUP COMPLETED SUCCESSFULLY');
  console.log('====================================================');
  await conn.close();
  process.exit(0);
}

cleanDatabase().catch((err) => {
  console.error('❌ Database cleanup failed:', err);
  process.exit(1);
});
