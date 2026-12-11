import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { pool, write } from './db'
import { age, cookieName, cookieSettings, sign, verify } from './session'
import { ApiError, bad } from './http'

export async function currentUser() {
  const token = await verify((await cookies()).get(cookieName)?.value)
  if (!token) return null
  const { rows: [user] } = await pool.query(
    `SELECT u.id,u.username,u.role,m.id AS mahasiswa_id,d.id AS dosen_id,m.prodi_id,
      coalesce(m.nama,d.nama,u.username) AS nama FROM sesi s JOIN users u ON u.id=s.user_id
      LEFT JOIN mahasiswa m ON m.user_id=u.id LEFT JOIN dosen d ON d.user_id=u.id
      WHERE s.id=$1 AND s.kedaluwarsa>now() AND u.aktif AND u.role=$2`, [token.sub,token.role],
  )
  return user ?? null
}
export async function guard(allowed) {
  const user = await currentUser()
  if (!user) throw new ApiError(401, 'Silakan masuk.')
  if (!allowed.includes(user.role) || (user.role==='dosen'&&!user.dosen_id) ||
      (user.role==='mahasiswa'&&!user.mahasiswa_id)) throw new ApiError(403, 'Akses ditolak.')
  return user
}
export async function pageUser(role) {
  const user = await currentUser()
  if (!user) redirect('/login?reauth=1')
  if (user.role !== role) redirect('/'+user.role)
  return user
}
export async function login({ username, password }) {
  if (typeof username !== 'string' || !username.trim() || username.length>100 ||
      typeof password !== 'string' || !password || Buffer.byteLength(password)>72) throw bad('Isi nama pengguna dan kata sandi yang valid.')
  const { rows:[user] } = await pool.query('SELECT id,username,password_hash,role,aktif FROM users WHERE username=$1',[username.trim()])
  if (!(await bcrypt.compare(password,user?.password_hash ?? '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYkYD3z2N4uBFFx0ffZL8DTcSVZxm5vW')) || !user?.aktif) {
    throw new ApiError(401,'Nama pengguna atau kata sandi salah.')
  }
  const jar = await cookies()
  const previous = await verify(jar.get(cookieName)?.value)
  const sid = randomUUID()
  const token = await sign(sid,user.role)
  await write(async (db) => {
    const result = await db.query(
      `INSERT INTO sesi(id,user_id,kedaluwarsa) SELECT $1,id,now()+($2::integer*interval '1 second')
        FROM users WHERE id=$3 AND aktif AND password_hash=$4 AND role=$5`, [sid,age,user.id,user.password_hash,user.role],
    )
    if (!result.rowCount) throw new ApiError(401,'Akun tidak tersedia.')
    if (previous) await db.query('DELETE FROM sesi WHERE id=$1',[previous.sub])
  })
  jar.set(cookieName,token,cookieSettings(age))
  return { user: { id:user.id, username:user.username, role:user.role }, redirect:'/'+user.role }
}
export async function logout() {
  const jar = await cookies()
  const token = await verify(jar.get(cookieName)?.value)
  if (token) await pool.query('DELETE FROM sesi WHERE id=$1',[token.sub])
  jar.set(cookieName,'',cookieSettings(0))
  return null
}
