import { ApiError } from './http.ts'

// Isti oblik kao ZodIssue, da `extra` izgleda kao u originalnom API-ju
export interface Issue {
  code: string
  path: (string | number)[]
  message: string
  [key: string]: unknown
}

export const MIN_SIZE = 1
export const MAX_SIZE = 24
const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

const typeOf = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v)

const invalidType = (path: string[], expected: string, value: unknown): Issue => ({
  code: 'invalid_type',
  expected,
  received: typeOf(value),
  path,
  message: `Expected ${expected}, received ${typeOf(value)}`,
})

function checkString(
  issues: Issue[],
  field: string,
  value: unknown,
  min: number,
  max: number,
): value is string {
  if (typeof value !== 'string') {
    issues.push(invalidType([field], 'string', value))
    return false
  }
  if (value.length < min) {
    issues.push({
      code: 'too_small', type: 'string', minimum: min, inclusive: true, path: [field],
      message: `String must contain at least ${min} character(s)`,
    })
  } else if (value.length > max) {
    issues.push({
      code: 'too_big', type: 'string', maximum: max, inclusive: true, path: [field],
      message: `String must contain at most ${max} character(s)`,
    })
  }
  return true
}

function asObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError('INVALID_DATA', [invalidType([], 'object', body)])
  }
  return body as Record<string, unknown>
}

function throwIfAny(issues: Issue[]) {
  if (issues.length > 0) throw new ApiError('INVALID_DATA', issues)
}

// ---------- korisnici ----------

// Login: samo proveravamo da su oba polja stringovi
export function parseLogin(body: unknown) {
  const obj = asObject(body)
  const issues: Issue[] = []
  for (const field of ['username', 'password']) {
    if (typeof obj[field] !== 'string') issues.push(invalidType([field], 'string', obj[field]))
  }
  throwIfAny(issues)
  return { username: obj.username as string, password: obj.password as string }
}

// Register: username 2-32, password 8-128
export function parseRegister(body: unknown) {
  const obj = asObject(body)
  const issues: Issue[] = []
  checkString(issues, 'username', obj.username, 2, 32)
  checkString(issues, 'password', obj.password, 8, 128)
  throwIfAny(issues)
  return { username: obj.username as string, password: obj.password as string }
}

// ---------- crteži ----------

// Ime 1-40 znakova, picture_data: 2D matrica stringova.
// Pogrešan TIP -> INVALID_DATA; ispravan tip, ali pogrešan sadržaj
// (nije kvadratna, van 1..24, loša boja) -> BAD_PICTURE_DATA.
function parseName(issues: Issue[], value: unknown): string | undefined {
  return checkString(issues, 'name', value, 1, 40) ? value : undefined
}

function parsePictureData(issues: Issue[], value: unknown): string[][] | undefined {
  if (!Array.isArray(value)) {
    issues.push(invalidType(['picture_data'], 'array', value))
    return undefined
  }
  let ok = true
  value.forEach((col, x) => {
    if (!Array.isArray(col)) {
      issues.push(invalidType(['picture_data', String(x)], 'array', col))
      ok = false
      return
    }
    col.forEach((cell, y) => {
      if (typeof cell !== 'string') {
        issues.push(invalidType(['picture_data', String(x), String(y)], 'string', cell))
        ok = false
      }
    })
  })
  return ok ? (value as string[][]) : undefined
}

function assertPictureFormat(data: string[][]) {
  const n = data.length
  const square = data.every((col) => col.length === n)
  const inRange = n >= MIN_SIZE && n <= MAX_SIZE
  const colors = data.every((col) => col.every((c) => COLOR.test(c)))
  if (!square || !inRange || !colors) throw new ApiError('BAD_PICTURE_DATA')
}

export function parseNewPicture(body: unknown) {
  const obj = asObject(body)
  const issues: Issue[] = []
  const name = parseName(issues, obj.name)
  const data = parsePictureData(issues, obj.picture_data)
  throwIfAny(issues)
  assertPictureFormat(data!)
  return { name: name!, picture_data: data! }
}

// PATCH: Partial<BasePictureDto>
export function parsePictureUpdate(body: unknown) {
  const obj = asObject(body)
  const issues: Issue[] = []
  const result: { name?: string; picture_data?: string[][] } = {}
  if (obj.name !== undefined) result.name = parseName(issues, obj.name)
  if (obj.picture_data !== undefined) result.picture_data = parsePictureData(issues, obj.picture_data)
  throwIfAny(issues)
  if (result.picture_data) assertPictureFormat(result.picture_data)
  return result
}

// ---------- query parametri za GET /pictures/ ----------

function intParam(issues: Issue[], name: string, raw: string | null, def: number, min: number, max: number) {
  if (raw === null) return def
  const n = Number(raw)
  if (raw.trim() === '' || !Number.isInteger(n) || n < min || n > max) {
    issues.push({
      code: 'custom', path: [name],
      message: `${name} must be an integer between ${min} and ${max}`,
    })
    return def
  }
  return n
}

export function parseListQuery(params: URLSearchParams) {
  const issues: Issue[] = []
  const limit = intParam(issues, 'limit', params.get('limit'), 10, 1, 25)
  const page = intParam(issues, 'page', params.get('page'), 1, 1, Number.MAX_SAFE_INTEGER)

  let olderFirst = false
  const raw = params.get('older_first')
  if (raw !== null) {
    if (raw === 'true' || raw === '1') olderFirst = true
    else if (raw === 'false' || raw === '0') olderFirst = false
    else issues.push({ code: 'custom', path: ['older_first'], message: 'older_first must be true or false' })
  }
  throwIfAny(issues)

  return { limit, page, olderFirst, author: params.get('author') || undefined }
}