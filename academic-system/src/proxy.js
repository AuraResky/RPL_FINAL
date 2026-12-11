import { NextResponse } from 'next/server'
import { cookieName, roles, verify } from './lib/session'

export async function proxy(request) {
  const token = await verify(request.cookies.get(cookieName)?.value)
  const { pathname, searchParams } = request.nextUrl
  const section = pathname.split('/')[1]
  const redirect = (path) => NextResponse.redirect(new URL(path,request.url))
  if (pathname === '/') return redirect(token ? '/'+token.role : '/login')
  if (pathname === '/login' && token && searchParams.get('reauth') !== '1') return redirect('/'+token.role)
  if (roles.includes(section)) {
    if (!token) return redirect('/login')
    if (token.role !== section) return redirect('/'+token.role)
  }
  return NextResponse.next()
}
export const config = { matcher: ['/','/login','/admin/:path*','/dosen/:path*','/mahasiswa/:path*'] }
