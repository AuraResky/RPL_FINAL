import { SignJWT, jwtVerify } from 'jose'

export const cookieName = 'akasia_session'
export const roles = ['admin', 'dosen', 'mahasiswa']
export const age = 8 * 3600
function key() {
  const secret = process.env.SESSION_SECRET ?? ''
  if (Buffer.byteLength(secret) < 32 || secret.startsWith('ganti_dengan_')) throw new Error('Isi SESSION_SECRET dengan kunci acak minimal 32 byte.')
  return new TextEncoder().encode(secret)
}
export function sign(sessionId, role) {
  return new SignJWT({ role }).setSubject(sessionId).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+age).sign(key())
}
export async function verify(token) {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ['HS256'], requiredClaims: ['exp','sub'] })
    if (roles.includes(payload.role) && /^[a-f0-9-]{36}$/.test(payload.sub)) return payload
  } catch {}
  return null
}
export function cookieSettings(maxAge) {
  return { httpOnly: true, secure: new URL(process.env.APP_ORIGIN).protocol === 'https:', sameSite: 'lax', path: '/', maxAge }
}
