import { roles } from '@/lib/session'
import { requireRole } from '@/lib/permissions'
import { json, route } from '@/services/core/http'

export const GET = route(async () => {
  const { id, username, role } = await requireRole(roles)
  return json({ id, username, role })
})
