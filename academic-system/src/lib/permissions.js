import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { ApiError } from '@/services/core/http'

export async function requireRole(roles) {
  const user = await getCurrentUser()
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.')
  if (!roles.includes(user.role)) throw new ApiError(403, 'FORBIDDEN', 'Akses ditolak.')
  return user
}

export async function requirePageRole(role) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?reauth=1')
  if (user.role !== role) redirect('/' + user.role)
  return user
}
