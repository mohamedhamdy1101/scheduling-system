import { pool } from './pool';

/**
 * Fix all sequences to be in sync with current MAX(id) values
 * This is useful after importing data or when sequences get out of sync
 */
async function fixSequences() {
  const client = await pool.connect();
  
  try {
    console.log('Fixing database sequences...');
    
    // List of all tables with sequences
    const tables = [
      'institutions',
      'departments',
      'users',
      'teachers',
      'students',
      'courses',
      'groups',
      'halls',
      'terms',
      'timeslots',
      'enrollments',
      'availability',
      'schedule_runs',
      'assignments',
      'print_templates',
      'audit_logs',
    ];
    
    for (const table of tables) {
      const sequenceName = `${table}_id_seq`;
      
      try {
        // Get the current max ID from the table
        const maxResult = await client.query(
          `SELECT COALESCE(MAX(id), 0) as max_id FROM ${table}`
        );
        const maxId = parseInt(maxResult.rows[0].max_id);
        
        // If maxId is 0 (table is empty), set to 1 so next value will be 1
        // Otherwise, set to maxId so next value will be maxId + 1
        const sequenceValue = maxId === 0 ? 0 : maxId;
        
        if (maxId === 0) {
          // For empty tables, reset to start from 1
          await client.query(
            `SELECT setval('${sequenceName}', 1, false)`
          );
          console.log(`✓ Fixed ${sequenceName} - table is empty, reset to start from 1`);
        } else {
          // Set the sequence to the max ID (next value will be maxId + 1)
          // Using setval with true means the next nextval() will return maxId + 1
          await client.query(
            `SELECT setval('${sequenceName}', $1, true)`,
            [maxId]
          );
          console.log(`✓ Fixed ${sequenceName} - max ID: ${maxId}, next will be: ${maxId + 1}`);
        }
      } catch (error: any) {
        // Table might not exist or sequence might not exist, skip it
        if (error.message.includes('does not exist')) {
          console.log(`⚠ Skipping ${sequenceName} - table or sequence does not exist`);
        } else {
          console.error(`✗ Error fixing ${sequenceName}:`, error.message);
        }
      }
    }
    
    console.log('All sequences fixed successfully!');
  } catch (error) {
    console.error('Failed to fix sequences:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

fixSequences().then(() => {
  process.exit(0);
}).catch((error) => {
  console.error('Unexpected error:', error);
  process.exit(1);
});

