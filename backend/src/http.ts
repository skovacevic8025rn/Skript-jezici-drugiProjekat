import type { IncomingMessage, ServerResponse } from 'node:http'

// Svi kodovi grešaka iz API dokumentacije + HTTP status za svaki
export type ErrorCode =
  | 'DUPLICATE_USERNAME'
  | 'BAD_PICTURE_DATA'
  | 'LOGGED_IN'
  | 'INCORRECT_CREDENTIALS'
  | 'INVALID_DATA'
  | 'NO_SUCH_ENTITY'
  | 'NOT_YOURS'
  | 'NOT_AUTHENTICATED'
  | 'INTERNAL_ERROR'

const STATUS: Record<ErrorCode, number> = {
  DUPLICATE_USERNAME: 409,
  BAD_PICTURE_DATA: 400,
  LOGGED_IN: 403,
  INCORRECT_CREDENTIALS: 401,
  INVALID_DATA: 400,
  NO_SUCH_ENTITY: 404,
  NOT_YOURS: 403,
  NOT_AUTHENTICATED: 401,
  INTERNAL_ERROR: 500, // greške nikada nisu 2xx
}

// Bacamo je iz handlera; app.ts je pretvara u { failed: true, code, extra? }
export class ApiError extends Error {
  code: ErrorCode
  extra?: unknown

  constructor(code: ErrorCode, extra?: unknown) {
    super(code)
    this.code = code
    this.extra = extra
  }

  get status() {
    return STATUS[this.code]
  }
}

const MAX_BODY_BYTES = 1024 * 1024

// Čita JSON telo zahteva; prazno telo -> undefined
export async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > MAX_BODY_BYTES) {
      throw new ApiError('INVALID_DATA', [{ code: 'custom', path: [], message: 'Request body too large' }])
    }
    chunks.push(chunk as Buffer)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (text.trim() === '') return undefined
  try {
    return JSON.parse(text)
  } catch {
    throw new ApiError('INVALID_DATA', [{ code: 'custom', path: [], message: 'Malformed JSON' }])
  }
}

// CORS: frontend (vite, :5173) i backend su na različitim originima
export function setCors(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
}

export function sendJson(res: ServerResponse, status: number, body: unknown) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
  })
  res.end(text)
}