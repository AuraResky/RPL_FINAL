import { cookies } from 'next/headers'
import { getSession } from '@/lib/auth'
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session'
import { revokeSession } from '@/services/core/auth'
import { checkOrigin, json, route } from '@/services/core/http'

export const POST = route(async (request) => {
  checkOrigin(request)
  const session = await getSession()
  if (session) await revokeSession(session.id)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, '', sessionCookieOptions(0))
  return json(null)
})
