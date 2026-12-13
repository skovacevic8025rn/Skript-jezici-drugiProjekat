import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export interface UserRow {
  user_id: string
  username: string
  password_hash: string
}

export interface PictureDto {
  picture_id: string
  name: string
  picture_data: string[][]
  author: { user_id: string; username: string }
  created_at: string
  updated_at: string
}

// path = ':memory:' za testove
export function openDb(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      user_id       TEXT PRIMARY KEY,
      username      TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pictures (
      picture_id   TEXT PRIMARY KEY,
      author_id    TEXT NOT NULL REFERENCES users(user_id),
      name         TEXT NOT NULL,
      picture_data TEXT NOT NULL,   -- JSON: string[][]
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_pictures_author  ON pictures(author_id);
    CREATE INDEX IF NOT EXISTS idx_pictures_created ON pictures(created_at);
  `)
  return db
}

const PICTURE_SELECT = `
  SELECT p.picture_id, p.name, p.picture_data, p.created_at, p.updated_at,
         p.author_id, u.username AS author_username
  FROM pictures p JOIN users u ON u.user_id = p.author_id
`

function toDto(row: Record<string, unknown>): PictureDto {
  return {
    picture_id: row.picture_id as string,
    name: row.name as string,
    picture_data: JSON.parse(row.picture_data as string),
    author: { user_id: row.author_id as string, username: row.author_username as string },
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  }
}

// Sve SQL upite držimo na jednom mestu, da handleri ostanu čitljivi
export function createRepo(db: DatabaseSync) {
  return {
    findUserByName(username: string): UserRow | undefined {
      return db.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserRow | undefined
    },

    // baca grešku ako username već postoji (UNIQUE)
    insertUser(id: string, username: string, passwordHash: string) {
      db.prepare('INSERT INTO users (user_id, username, password_hash, created_at) VALUES (?, ?, ?, ?)')
        .run(id, username, passwordHash, new Date().toISOString())
    },

    insertPicture(id: string, authorId: string, name: string, data: string[][]) {
      const now = new Date().toISOString()
      db.prepare(
        'INSERT INTO pictures (picture_id, author_id, name, picture_data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run(id, authorId, name, JSON.stringify(data), now, now)
    },

    getPicture(id: string): PictureDto | undefined {
      const row = db.prepare(`${PICTURE_SELECT} WHERE p.picture_id = ?`).get(id)
      return row ? toDto(row) : undefined
    },

    listPictures(opts: { limit: number; page: number; olderFirst: boolean; author?: string }) {
      const where = opts.author ? 'WHERE p.author_id = ?' : ''
      const args = opts.author ? [opts.author] : []
      const dir = opts.olderFirst ? 'ASC' : 'DESC'

      const rows = db
        .prepare(
          `${PICTURE_SELECT} ${where}
           ORDER BY p.created_at ${dir}, p.rowid ${dir}
           LIMIT ? OFFSET ?`,
        )
        .all(...args, opts.limit, (opts.page - 1) * opts.limit)

      const { total } = db
        .prepare(`SELECT COUNT(*) AS total FROM pictures p ${where}`)
        .get(...args) as { total: number }

      return { pictures: rows.map(toDto), total }
    },

    updatePicture(id: string, changes: { name?: string; picture_data?: string[][] }) {
      const sets: string[] = ['updated_at = ?']
      const args: (string | number)[] = [new Date().toISOString()]
      if (changes.name !== undefined) {
        sets.push('name = ?')
        args.push(changes.name)
      }
      if (changes.picture_data !== undefined) {
        sets.push('picture_data = ?')
        args.push(JSON.stringify(changes.picture_data))
      }
      db.prepare(`UPDATE pictures SET ${sets.join(', ')} WHERE picture_id = ?`).run(...args, id)
    },

    deletePicture(id: string) {
      db.prepare('DELETE FROM pictures WHERE picture_id = ?').run(id)
    },
  }
}

export type Repo = ReturnType<typeof createRepo>