import { createServer } from 'node:http'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

const PORT = Number(process.env.PORT ?? 3000)
const DB_PATH = process.env.DB_PATH ?? './data/pixel.db'

let secret = process.env.JWT_SECRET
if (!secret) {
  console.warn('JWT_SECRET nije postavljen, koristim razvojni ključ (nemoj tako na produkciji).')
  secret = 'dev-secret-change-me'
}

const db = openDb(DB_PATH)
const server = createServer(createApp(db, secret))

server.listen(PORT, () => {
  console.log(`API radi na http://localhost:${PORT}/api`)
})