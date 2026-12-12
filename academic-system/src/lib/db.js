import { Pool } from 'pg'

export const pool = globalThis.akasiaPool ?? new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 })
if (process.env.NODE_ENV !== 'production') globalThis.akasiaPool = pool

export async function write(work) {
  const db = await pool.connect()
  try {
    await db.query('BEGIN')
    await db.query('SELECT pg_advisory_xact_lock(30026)')
    const result = await work(db)
    await db.query('COMMIT')
    return result
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally { db.release() }
}
