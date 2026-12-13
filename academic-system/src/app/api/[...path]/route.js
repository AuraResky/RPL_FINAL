import { unstable_rethrow } from 'next/navigation'

import { academic } from '@/lib/academic'
import { admin } from '@/lib/admin'
import { guard, login, logout } from '@/lib/auth'
import { ApiError, body, missing, sameOrigin } from '@/lib/http'
import { roles } from '@/lib/session'

const headers = {
  'Cache-Control': 'no-store',
}

const invalidDataCodes = new Set([
  '23514',
  '22007',
  '22008',
  '22P02',
])

const concurrentChangeCodes = new Set([
  '40001',
  '40P01',
])

async function handleAuth(request, action) {
  if (action === 'login' && request.method === 'POST') {
    const input = await body(request)
    return login(input)
  }

  if (action === 'logout' && request.method === 'POST') {
    sameOrigin(request)
    return logout()
  }

  if (action === 'me' && request.method === 'GET') {
    const { id, username, role, nama } = await guard(roles)

    return {
      id,
      username,
      role,
      nama,
    }
  }

  throw missing()
}

function getErrorResponse(error, method) {
  if (error instanceof ApiError) {
    return {
      status: error.status,
      message: error.message,
    }
  }

  const code = error?.code

  if (code === '23505' && error.constraint === 'semester_aktif') {
    return {
      status: 409,
      message:
        'Hanya satu semester yang boleh aktif. Nonaktifkan semester yang sedang aktif sebelum mengaktifkan semester ini.',
    }
  }

  if (code === '23505' && error.constraint === 'semester_nama_key') {
    return {
      status: 409,
      message: 'Nama semester sudah terdaftar. Gunakan nama lain.',
    }
  }

  if (code === '23505') {
    return {
      status: 409,
      message:
        'Data dengan identitas yang sama sudah terdaftar. Periksa kembali isianmu.',
    }
  }

  if (code === '23503') {
    const message = method === 'DELETE'
      ? 'Data ini masih terhubung dengan catatan lain. Lepaskan keterkaitannya sebelum menghapus.'
      : 'Salah satu data yang kamu pilih sudah tidak tersedia. Muat ulang halaman, lalu pilih kembali.'

    return {
      status: 409,
      message,
    }
  }

  if (concurrentChangeCodes.has(code)) {
    return {
      status: 409,
      message: 'Data sedang diperbarui oleh proses lain. Muat ulang halaman, lalu coba lagi.',
    }
  }

  if (invalidDataCodes.has(code)) {
    return {
      status: 400,
      message: 'Ada isian yang belum sesuai. Periksa kembali data yang kamu masukkan.',
    }
  }

  return {
    status: 500,
    message: 'Terjadi kesalahan server. Silakan coba lagi.',
  }
}

async function handle(request, { params }) {
  const { method } = request

  try {
    const { path } = await params
    const [area, ...parts] = path
    const query = new URL(request.url).searchParams

    let data

    if (area === 'auth') {
      data = await handleAuth(request, parts[0])
    } else if (area === 'admin' || area === 'academic') {
      const allowedRoles = area === 'admin'
        ? ['admin']
        : ['dosen', 'mahasiswa']

      const user = await guard(allowedRoles)
      const input = method === 'GET' ? {} : await body(request)

      if (area === 'admin') {
        data = await admin(method, parts, input, query)
      } else {
        data = await academic(user, method, parts, input, query)
      }
    } else {
      throw missing()
    }

    const isCreation =
      method === 'POST' &&
      area !== 'auth' &&
      !parts.includes('persetujuan')

    return Response.json(
      {
        success: true,
        data,
      },
      {
        status: isCreation ? 201 : 200,
        headers,
      },
    )
  } catch (error) {
    unstable_rethrow(error)

    const { status, message } = getErrorResponse(error, method)

    if (status === 500) {
      console.error(error)
    }

    return Response.json(
      {
        success: false,
        error: {
          message,
        },
      },
      {
        status,
        headers,
      },
    )
  }
}

export const GET = handle
export const POST = handle
export const PATCH = handle
export const DELETE = handle