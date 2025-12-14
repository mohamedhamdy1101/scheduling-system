import { readFileSync } from 'fs';
import { join } from 'path';
import { pool } from './pool';

async function runSeed() {
  const client = await pool.connect();
  
  try {
    console.log('Seeding database...');
    const seeds = readFileSync(join(__dirname, '../../sql/seeds.sql'), 'utf8');
    await client.query(seeds);
    console.log('Database seeded successfully!');
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

runSeed().then(() => {
  console.log('Seeding complete');
  process.exit(0);
});

