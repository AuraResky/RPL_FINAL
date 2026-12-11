export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export const bad = (message) => new ApiError(400, message)
export const missing = (message = 'Data tidak ditemukan.') => new ApiError(404, message)
export const conflict = (message) => new ApiError(409, message)
export function id(value) {
  const number = Number(value)
  if (!/^\d+$/.test(String(value)) || !Number.isInteger(number) || number < 1 || number > 2147483647) throw bad('ID tidak valid.')
  return number
}
export function sameOrigin(request) {
  const origin = process.env.APP_ORIGIN
  if (!origin) throw new Error('APP_ORIGIN belum diatur')
  if (request.headers.get('origin') !== new URL(origin).origin) throw new ApiError(403, 'Asal permintaan tidak diizinkan.')
}
export async function body(request) {
  sameOrigin(request)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') throw bad('Gunakan JSON.')
  const value = await request.json().catch(() => null)
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad('Isi permintaan tidak valid.')
  return value
}
