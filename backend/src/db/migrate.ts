import { readFileSync } from 'fs';
import { join } from 'path';
import { pool } from './pool';

async function runMigration() {
  const client = await pool.connect();
  
  try {
    console.log('Running database schema...');
    const schema = readFileSync(join(__dirname, '../../sql/schema.sql'), 'utf8');
    await client.query(schema);
    console.log('Schema created successfully!');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

runMigration().then(() => {
  console.log('Migration complete');
  process.exit(0);
});

