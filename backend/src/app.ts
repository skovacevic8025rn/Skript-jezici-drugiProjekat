import type { IncomingMessage, ServerResponse } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { userFromRequest } from './auth.ts'
import { createRepo } from './db.ts'
import { ApiError, readJson, sendJson, setCors } from './http.ts'
import { routes, type Route } from './routes.ts'

const API_PREFIX = '/api'

// '/pictures/:id' -> RegExp koja hvata id
function compile(route: Route) {
  const pattern = route.path.replace(/:(\w+)/g, '(?<$1>[^/]+)')
  return { route, regex: new RegExp(`^${pattern}$`) }
}
const compiled = routes.map(compile)

// Vraća request listener koji možemo da zakačimo na http server (i kasnije na WebSocket)
export function createApp(db: DatabaseSync, secret: string) {
  const repo = createRepo(db)

  return async function handle(req: IncomingMessage, res: ServerResponse) {
    setCors(res)
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (!url.pathname.startsWith(API_PREFIX)) throw new ApiError('NO_SUCH_ENTITY')
      // skidamo prefiks i završnu kosu crtu: '/api/pictures/' -> '/pictures'
      const path = url.pathname.slice(API_PREFIX.length).replace(/\/+$/, '') || '/'

      for (const { route, regex } of compiled) {
        if (route.method !== req.method) continue
        const match = regex.exec(path)
        if (!match) continue

        const user = userFromRequest(req, secret)
        if (route.auth && !user) throw new ApiError('NOT_AUTHENTICATED')

        const result = await route.handler({
          repo,
          secret,
          user,
          params: { ...match.groups },
          query: url.searchParams,
          json: () => readJson(req),
        })
        sendJson(res, result.status, result.body)
        return
      }
      throw new ApiError('NO_SUCH_ENTITY')
    } catch (e) {
      if (e instanceof ApiError) {
        const body: Record<string, unknown> = { failed: true, code: e.code }
        if (e.extra !== undefined) body.extra = e.extra
        sendJson(res, e.status, body)
      } else {
        console.error(e)
        sendJson(res, 500, { failed: true, code: 'INTERNAL_ERROR' })
      }
    }
  }
}