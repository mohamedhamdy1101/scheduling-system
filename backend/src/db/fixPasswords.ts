/**
 * Utility script to fix password hashes in seeded data
 * Run this after seeding to set proper bcrypt hashes
 * 
 * Usage: tsx src/db/fixPasswords.ts
 */

import bcrypt from 'bcrypt';
import { query } from './query';

async function fixPasswords() {
  const defaultPassword = 'admin123';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  console.log('Updating password hashes...');

  // Update all users - update everyone with the new hash
  // This will set all user passwords to 'admin123'
  const result = await query(
    `UPDATE users SET password_hash = $1`,
    [passwordHash]
  );

  console.log(`Password hashes updated successfully! Updated ${result.rowCount || 0} users.`);
  console.log(`Default password for all users: ${defaultPassword}`);
}

fixPasswords().then(() => {
  process.exit(0);
}).catch((error) => {
  console.error('Error fixing passwords:', error);
  process.exit(1);
});

