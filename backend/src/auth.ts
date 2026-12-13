import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'

// ---------- lozinke (scrypt + so) ----------

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)))
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt)
  return `${salt.toString('hex')}:${key.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, keyHex] = stored.split(':')
  if (!saltHex || !keyHex) return false
  const expected = Buffer.from(keyHex, 'hex')
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'))
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

// ---------- JWT (HS256) ----------

export interface AuthUser {
  userId: string
  username: string
}

const b64url = (data: Buffer | string) => Buffer.from(data).toString('base64url')
const sign = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest()

export function signToken(user: AuthUser, secret: string, ttlSeconds = 60 * 60 * 24 * 7): string {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = b64url(
    JSON.stringify({ sub: user.userId, name: user.username, iat: now, exp: now + ttlSeconds }),
  )
  return `${header}.${payload}.${b64url(sign(`${header}.${payload}`, secret))}`
}

// Vraća korisnika ako je token ispravan i nije istekao, inače null
export function verifyToken(token: string, secret: string): AuthUser | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, payload, signature] = parts as [string, string, string]

  const expected = sign(`${header}.${payload}`, secret)
  const actual = Buffer.from(signature, 'base64url')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null

  try {
    const head = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'))
    if (head.alg !== 'HS256') return null
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof data.sub !== 'string' || typeof data.name !== 'string') return null
    if (typeof data.exp !== 'number' || data.exp < Math.floor(Date.now() / 1000)) return null
    return { userId: data.sub, username: data.name }
  } catch {
    return null
  }
}

// Authorization: Bearer <token>  ->  korisnik ili null
export function userFromRequest(req: IncomingMessage, secret: string): AuthUser | null {
  const header = req.headers.authorization
  if (!header) return null
  const [scheme, token] = header.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null
  return verifyToken(token, secret)
}