import { cookies } from 'next/headers'
import { getSession } from '@/lib/auth'
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session'
import { login, revokeSession } from '@/services/core/auth'
import { json, readMutation, route } from '@/services/core/http'

export const POST = route(async (request) => {
  const body = await readMutation(request)
  const previous = await getSession()
  const { token, maxAge, user } = await login(body)
  if (previous) await revokeSession(previous.id)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, sessionCookieOptions(maxAge))
  return json({ user, redirect: '/' + user.role })
})
