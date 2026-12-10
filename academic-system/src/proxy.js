import { NextResponse } from 'next/server'
import { roles, SESSION_COOKIE, verifySession } from '@/lib/session'

export async function proxy(request) {
  const { pathname, searchParams } = request.nextUrl
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value)
  const section = pathname.split('/')[1]
  const go = (path) => NextResponse.redirect(new URL(path, request.url))

  if (pathname === '/') return go(session ? '/' + session.role : '/login')
  if (pathname === '/login') {
    if (session && searchParams.get('reauth') !== '1') return go('/' + session.role)
    return NextResponse.next()
  }
  if (roles.includes(section)) {
    if (!session) return go('/login')
    if (session.role !== section) return go('/' + session.role)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/login', '/admin/:path*', '/dosen/:path*', '/mahasiswa/:path*'],
}
