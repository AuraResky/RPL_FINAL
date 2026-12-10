import { cookies } from 'next/headers'
import { pool } from '@/lib/db'
import { SESSION_COOKIE, verifySession } from '@/lib/session'

export async function getSession() {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value)
}

export async function getCurrentUser() {
  const session = await getSession()
  if (!session) return null

  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.role, m.id AS mahasiswa_id, d.id AS dosen_id
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN mahasiswa m ON m.user_id = u.id
     LEFT JOIN dosen d ON d.user_id = u.id
     WHERE s.id = $1 AND s.expires_at > CURRENT_TIMESTAMP
       AND u.is_active AND u.role = $2`,
    [session.id, session.role],
  )
  return rows[0] ?? null
}
