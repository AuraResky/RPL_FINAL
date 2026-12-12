import { readFile } from 'node:fs/promises'
import { Client } from 'pg'

if (!process.env.DATABASE_URL) throw new Error('Isi DATABASE_URL di .env.local.')
const db = new Client({ connectionString: process.env.DATABASE_URL })
await db.connect()
try {
  await db.query('BEGIN')
  await db.query('SELECT pg_advisory_xact_lock(30026)')
  const { rows: [check] } = await db.query("SELECT to_regclass('public.akasia_setup') AS done, to_regclass('public.users') AS existing")
  if (!check.done) {
    if (check.existing) throw new Error('Gunakan database PostgreSQL kosong khusus Akasia.')
    for (const file of ['schema.sql', 'seed.sql']) {
      await db.query(await readFile(new URL('./' + file, import.meta.url), 'utf8'))
    }
    await db.query('CREATE TABLE akasia_setup (created_at timestamptz DEFAULT now())')
  }
  await db.query('COMMIT')
  console.log('Database Akasia siap. Akun contoh: admin, dosen, mahasiswa, aura.')
} catch (error) {
  await db.query('ROLLBACK')
  throw error
} finally {
  await db.end()
}
