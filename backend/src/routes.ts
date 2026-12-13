import { randomUUID } from 'node:crypto'
import { hashPassword, signToken, verifyPassword, type AuthUser } from './auth.ts'
import type { Repo } from './db.ts'
import { ApiError } from './http.ts'
import {
  parseListQuery,
  parseLogin,
  parseNewPicture,
  parsePictureUpdate,
  parseRegister,
} from './validation.ts'

// Šta svaki handler dobija od app.ts
export interface Ctx {
  repo: Repo
  secret: string
  user: AuthUser | null          // null ako nema (validnog) tokena
  params: Record<string, string> // npr. { id: '...' } iz /pictures/:id
  query: URLSearchParams
  json: () => Promise<unknown>   // telo se čita tek kad zatreba
}

export interface Route {
  method: string
  path: string                   // npr. '/pictures/:id'
  auth: boolean                  // true -> NOT_AUTHENTICATED ako nema tokena
  handler: (ctx: Ctx) => Promise<{ status: number; body: unknown }>
}

const ok = (body: unknown, status = 200) => ({ status, body })

function requireUser(ctx: Ctx): AuthUser {
  if (!ctx.user) throw new ApiError('NOT_AUTHENTICATED')
  return ctx.user
}

// Učitava crtež i proverava da pripada ulogovanom korisniku
function ownPicture(ctx: Ctx) {
  const user = requireUser(ctx)
  const picture = ctx.repo.getPicture(ctx.params.id!)
  if (!picture) throw new ApiError('NO_SUCH_ENTITY')
  if (picture.author.user_id !== user.userId) throw new ApiError('NOT_YOURS')
  return picture
}

export const routes: Route[] = [
  // ---------- auth ----------
  {
    method: 'POST',
    path: '/auth/login',
    auth: false,
    async handler(ctx) {
      if (ctx.user) throw new ApiError('LOGGED_IN')
      const { username, password } = parseLogin(await ctx.json())

      const row = ctx.repo.findUserByName(username)
      // isti odgovor za "nema korisnika" i "pogrešna lozinka"
      if (!row || !(await verifyPassword(password, row.password_hash))) {
        throw new ApiError('INCORRECT_CREDENTIALS')
      }
      const token = signToken({ userId: row.user_id, username: row.username }, ctx.secret)
      return ok({ failed: false, token, user_id: row.user_id, username: row.username })
    },
  },
  {
    method: 'POST',
    path: '/auth/register',
    auth: false,
    async handler(ctx) {
      if (ctx.user) throw new ApiError('LOGGED_IN')
      const { username, password } = parseRegister(await ctx.json())

      const hash = await hashPassword(password)
      const id = randomUUID()
      // provera + upis idu odmah jedno za drugim (sinhrono), pa nema trke
      if (ctx.repo.findUserByName(username)) throw new ApiError('DUPLICATE_USERNAME')
      try {
        ctx.repo.insertUser(id, username, hash)
      } catch (e) {
        if (String(e).includes('UNIQUE')) throw new ApiError('DUPLICATE_USERNAME')
        throw e
      }
      return ok({ failed: false, user_id: id }, 201)
    },
  },

  // ---------- crteži ----------
  {
    method: 'POST',
    path: '/pictures',
    auth: true,
    async handler(ctx) {
      const user = requireUser(ctx)
      const { name, picture_data } = parseNewPicture(await ctx.json())
      const id = randomUUID()
      ctx.repo.insertPicture(id, user.userId, name, picture_data)
      return ok({ failed: false, picture_id: id }, 201)
    },
  },
  {
    method: 'GET',
    path: '/pictures',
    auth: false,
    async handler(ctx) {
      return ok(ctx.repo.listPictures(parseListQuery(ctx.query))) // { pictures, total }
    },
  },
  {
    method: 'GET',
    path: '/pictures/:id',
    auth: false,
    async handler(ctx) {
      const picture = ctx.repo.getPicture(ctx.params.id!)
      if (!picture) throw new ApiError('NO_SUCH_ENTITY')
      return ok({ failed: false, picture })
    },
  },
  {
    method: 'PATCH',
    path: '/pictures/:id',
    auth: true,
    async handler(ctx) {
      ownPicture(ctx) // NOT_AUTHENTICATED / NO_SUCH_ENTITY / NOT_YOURS
      const changes = parsePictureUpdate(await ctx.json())
      ctx.repo.updatePicture(ctx.params.id!, changes)
      return ok({ failed: false })
    },
  },
  {
    method: 'DELETE',
    path: '/pictures/:id',
    auth: true,
    async handler(ctx) {
      ownPicture(ctx)
      ctx.repo.deletePicture(ctx.params.id!)
      return ok({ failed: false })
    },
  },
]