import { unstable_rethrow } from 'next/navigation'

export class ApiError extends Error {
  constructor(status, code, message, fields = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export function json(data, status = 200) {
  return Response.json({ success: true, data }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

export function route(handler) {
  return async (...args) => {
    try {
      return await handler(...args)
    } catch (error) {
      unstable_rethrow(error)
      const conflict = ['23505', '23503', '23P01', '40001', '40P01'].includes(error.code)
      const failure = error instanceof ApiError ? error : conflict
        ? new ApiError(409, 'CONFLICT', 'Data bentrok atau masih memiliki relasi.')
        : new ApiError(500, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.')
      if (failure.status === 500) console.error(error)
      return Response.json({
        success: false,
        error: { code: failure.code, message: failure.message, fields: failure.fields },
      }, { status: failure.status, headers: { 'Cache-Control': 'no-store' } })
    }
  }
}

export function checkOrigin(request) {
  const origin = process.env.APP_ORIGIN
  if (!origin) throw new Error('APP_ORIGIN belum diatur')
  if (request.headers.get('origin') !== new URL(origin).origin) {
    throw new ApiError(403, 'INVALID_ORIGIN', 'Origin permintaan tidak diizinkan.')
  }
}

export async function readMutation(request) {
  checkOrigin(request)
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') {
    throw new ApiError(400, 'INVALID_CONTENT_TYPE', 'Gunakan application/json.')
  }
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'INVALID_INPUT', 'Body JSON harus berupa objek.')
  }
  return body
}
