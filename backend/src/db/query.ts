import { PoolClient, QueryResult } from 'pg';
import { pool } from './pool';

export interface QueryOptions {
  client?: PoolClient;
}

/**
 * Execute a parameterized query with optional client
 */
export async function query<T = any>(
  text: string,
  params?: any[],
  options?: QueryOptions
): Promise<QueryResult<T>> {
  const client = options?.client || pool;
  return client.query<T>(text, params);
}

/**
 * Execute a query within a transaction
 */
export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get a single row or null
 */
export async function queryOne<T = any>(
  text: string,
  params?: any[],
  options?: QueryOptions
): Promise<T | null> {
  const result = await query<T>(text, params, options);
  return result.rows[0] || null;
}

/**
 * Get multiple rows
 */
export async function queryMany<T = any>(
  text: string,
  params?: any[],
  options?: QueryOptions
): Promise<T[]> {
  const result = await query<T>(text, params, options);
  return result.rows;
}

