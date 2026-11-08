const { MongoClient } = require('mongodb');

async function main() {
  const mongoUri = 'mongodb://rentacarapp:rentacarapp123@ac-pq7mf95-shard-00-00.oledrkn.mongodb.net:27017,ac-pq7mf95-shard-00-01.oledrkn.mongodb.net:27017,ac-pq7mf95-shard-00-02.oledrkn.mongodb.net:27017/rentacar?tls=true&replicaSet=atlas-2fzpak-shard-0&authSource=admin&retryWrites=true&w=majority';
  
  console.log('Connecting to MongoDB...');
  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db('rentacar');
  
  const cars = await db.collection('cars').find({}).toArray();
  console.log('\n--- CARS IN DATABASE (' + cars.length + ') ---');
  for (const c of cars) {
    console.log(`ID: ${c._id} | Plate: "${c.matricule}" | Brand: ${c.brand} ${c.model} | IMEI: "${c.gpsImei || ''}" | Provider: "${c.gpsProvider || ''}"`);
  }

  // 1. Check Traci.tn
  console.log('\n--- CHECKING TRACI.TN ---');
  try {
    const loginRes = await fetch('https://traci.tn/apitraci/v2/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jameihedi', password: 'password' }) // wait, let's check traci login format
    });
    console.log('Traci login status:', loginRes.status);
  } catch (e) {
    console.log('Traci error:', e.message);
  }

  // 2. Check Winnou.tn
  console.log('\n--- CHECKING WINNOU.TN ---');
  try {
    const body = new URLSearchParams({
      cmd: 'login',
      username: 'hedijamai',
      password: 'password', // wait, let's check winnou login in winnou-poller.service.ts
    });
    // Let's check winnou-poller
  } catch (e) {
    console.log('Winnou error:', e.message);
  }

  await client.close();
}

main().catch(console.error);
