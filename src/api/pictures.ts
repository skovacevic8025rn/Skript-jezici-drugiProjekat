import { useAuthStore } from '../stores/auth'

const BASE_URL = 'https://pixeldraw.cituljko.pp.ua/api'

export interface Picture {
  picture_id: string
  name: string
  picture_data: string[][]
  author: { user_id: string; username: string }
  created_at: string
  updated_at: string
}

// zajednička funkcija za sve zahteve oko crteža
async function request<T>(path: string, method: string, body?: unknown, needsAuth = false): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  if (needsAuth) {
    const auth = useAuthStore()
    headers['Authorization'] = `Bearer ${auth.token}` // ovde šaljemo token
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()

  if (!res.ok || data.failed) {
    throw new Error(data.code ?? 'INTERNAL_ERROR')
  }
  return data as T
}

// POST /pictures/ (traži token)
export const createPicture = (name: string, picture_data: string[][]) =>
  request<{ picture_id: string }>('/pictures/', 'POST', { name, picture_data }, true)

// GET /pictures/:id (ne traži token)
export const getPicture = (id: string) =>
  request<{ picture: Picture }>(`/pictures/${id}`, 'GET')

// PATCH /pictures/:id (traži token; šaljemo samo ono što se menja)
export const updatePicture = (id: string, body: { name?: string; picture_data?: string[][] }) =>
  request<{ failed: false }>(`/pictures/${id}`, 'PATCH', body, true)