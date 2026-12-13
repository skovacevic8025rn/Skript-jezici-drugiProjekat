export const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

export async function login(username: string, password: string) {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await res.json()

  if (!res.ok || data.failed) {
    throw new Error(data.code ?? 'INTERNAL_ERROR')
  }
  return data as { token: string; user_id: string; username: string }
}

export async function register(username: string, password: string) {
  const res = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await res.json()

  if (!res.ok || data.failed) {
    throw new Error(data.code ?? 'INTERNAL_ERROR')
  }
  return data as { user_id: string }
}