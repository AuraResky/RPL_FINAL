import { requireRole } from '@/lib/permissions'
import { deleteResource, readResource, updateResource } from '@/services/core/admin'
import { json, readMutation, route } from '@/services/core/http'
import { positiveId, resourceFor, validateBody } from '@/validations/core/admin'

export const GET = route(async (_request, { params }) => {
  await requireRole(['admin'])
  const { resource, id } = await params
  return json(await readResource(resourceFor(resource), positiveId(id)))
})

export const PATCH = route(async (request, { params }) => {
  await requireRole(['admin'])
  const { resource, id } = await params
  const spec = resourceFor(resource)
  const values = validateBody(spec, await readMutation(request), false)
  return json(await updateResource(spec, positiveId(id), values))
})

export const DELETE = route(async (request, { params }) => {
  await requireRole(['admin'])
  await readMutation(request)
  const { resource, id } = await params
  return json(await deleteResource(resourceFor(resource), positiveId(id)))
})
