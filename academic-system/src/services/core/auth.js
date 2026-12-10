import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { pool } from '@/lib/db'
import { roles, SESSION_SECONDS, signSession } from '@/lib/session'
import { ApiError } from '@/services/core/http'

const dummyHash = '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYkYD3z2N4uBFFx0ffZL8DTcSVZxm5vW'

export async function login({ username, password }) {
  if (typeof username !== 'string' || !username.trim() || username.length > 100 ||
      typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    throw new ApiError(400, 'INVALID_INPUT', 'Isi username dan password yang valid.')
  }

  const { rows: [user] } = await pool.query(
    'SELECT id, username, role, password_hash, is_active FROM users WHERE username = $1',
    [username.trim()],
  )
  const matched = await bcrypt.compare(password, user?.password_hash ?? dummyHash)
  const invalid = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Username atau password salah.')
  if (!matched || !user?.is_active || !roles.includes(user.role)) throw invalid()

  const id = randomBytes(32).toString('hex')
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  const token = await signSession(id, user.role, expiresAt)
  const result = await pool.query(
    `INSERT INTO sessions (id, user_id, expires_at)
     SELECT $1, id, $2 FROM users
     WHERE id = $3 AND is_active AND role = $4 AND password_hash = $5`,
    [id, new Date(expiresAt * 1000), user.id, user.role, user.password_hash],
  )
  if (!result.rowCount) throw invalid()
  return { token, maxAge: expiresAt - Math.floor(Date.now() / 1000),
    user: { id: user.id, username: user.username, role: user.role } }
}

export function revokeSession(id) {
  return pool.query('DELETE FROM sessions WHERE id = $1', [id])
}
