import { SignJWT, jwtVerify } from 'jose'

export const SESSION_COOKIE = 'academic_session'
export const SESSION_SECONDS = 8 * 60 * 60
export const roles = ['admin', 'dosen', 'mahasiswa']

function signingKey() {
  const secret = process.env.SESSION_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('SESSION_SECRET harus berukuran minimal 32 byte')
  }
  return new TextEncoder().encode(secret)
}

export function signSession(id, role, expiresAt) {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setExpirationTime(expiresAt)
    .sign(signingKey())
}

export async function verifySession(token) {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, signingKey(), {
      algorithms: ['HS256'],
      requiredClaims: ['sub', 'exp'],
    })
    if (!roles.includes(payload.role) || !/^[a-f0-9]{64}$/.test(payload.sub)) return null
    return { id: payload.sub, role: payload.role }
  } catch {
    return null
  }
}

export function sessionCookieOptions(maxAge) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: new URL(process.env.APP_ORIGIN).protocol === 'https:',
    path: '/',
    maxAge,
  }
}
