import { requireRole } from '@/lib/permissions'
import { createResource, readResource } from '@/services/core/admin'
import { json, readMutation, route } from '@/services/core/http'
import { resourceFor, validateBody } from '@/validations/core/admin'

export const GET = route(async (_request, { params }) => {
  await requireRole(['admin'])
  return json(await readResource(resourceFor((await params).resource)))
})

export const POST = route(async (request, { params }) => {
  await requireRole(['admin'])
  const resource = resourceFor((await params).resource)
  const values = validateBody(resource, await readMutation(request), true)
  return json(await createResource(resource, values), 201)
})
