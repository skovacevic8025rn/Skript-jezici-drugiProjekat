import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'
import type { DatabaseSync } from 'node:sqlite'
import { WebSocket, WebSocketServer } from 'ws'
import { verifyToken, type AuthUser } from './auth.ts'
import { createRepo, type Repo } from './db.ts'

// WebSocket adresa: ws://host:3000/api/ws?picture=<id>&token=<jwt>
// (browser ne može da pošalje Authorization header pri otvaranju soketa,
// zato token ide u query)
const WS_PATH = '/api/ws'

const MIN_SIZE = 1
const MAX_SIZE = 24
const BLANK_COLOR = '#ffffff'
const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

// Kodovi kojima server zatvara vezu; klijent po njima zna da NE treba da se ponovo povezuje
export const CLOSE_NOT_AUTHENTICATED = 4401
export const CLOSE_NO_SUCH_ENTITY = 4404

interface Client {
  id: string          // jedinstven po vezi (isti korisnik u dva taba = dva klijenta)
  user: AuthUser
  socket: WebSocket
  alive: boolean
}

// "Soba" postoji u memoriji dok god je bar jedan korisnik na crtežu.
// Izmene iz sobe se NE upisuju u bazu: to radi samo autor preko PATCH-a.
interface Room {
  size: number                  // trenutna (vidljiva) veličina platna
  full: string[][]              // uvek 24x24, kao fullGrid u frontendu
  clients: Map<string, Client>
}

const isCoord = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < max

function buildRoom(data: string[][]): Room {
  const full = Array.from({ length: MAX_SIZE }, () => Array<string>(MAX_SIZE).fill(BLANK_COLOR))
  for (let x = 0; x < Math.min(data.length, MAX_SIZE); x++) {
    for (let y = 0; y < Math.min(data[x]!.length, MAX_SIZE); y++) {
      full[x]![y] = data[x]![y]!
    }
  }
  return { size: Math.min(MAX_SIZE, Math.max(MIN_SIZE, data.length)), full, clients: new Map() }
}

export function attachCollab(server: Server, db: DatabaseSync, secret: string) {
  const repo: Repo = createRepo(db)
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 })
  const rooms = new Map<string, Room>()

  function send(client: Client, msg: unknown) {
    if (client.socket.readyState === WebSocket.OPEN) client.socket.send(JSON.stringify(msg))
  }

  function broadcast(room: Room, msg: unknown, exceptId?: string) {
    for (const client of room.clients.values()) {
      if (client.id !== exceptId) send(client, msg)
    }
  }

  function handleMessage(room: Room, client: Client, raw: string) {
    let msg: any
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }
    if (typeof msg !== 'object' || msg === null) return

    switch (msg.type) {
      case 'cursor': {
        // x,y = ćelija iznad koje je miš; null,null = miš je napustio platno
        const leaving = msg.x === null && msg.y === null
        if (!leaving && !(isCoord(msg.x, MAX_SIZE) && isCoord(msg.y, MAX_SIZE))) return
        broadcast(room, { type: 'cursor', client_id: client.id, x: msg.x, y: msg.y }, client.id)
        break
      }
      case 'paint': {
        if (!isCoord(msg.x, room.size) || !isCoord(msg.y, room.size)) return
        if (typeof msg.color !== 'string' || !COLOR.test(msg.color)) return
        room.full[msg.x]![msg.y] = msg.color
        broadcast(room, { type: 'paint', x: msg.x, y: msg.y, color: msg.color }, client.id)
        break
      }
      case 'resize': {
        if (typeof msg.size !== 'number' || !Number.isInteger(msg.size)) return
        if (msg.size < MIN_SIZE || msg.size > MAX_SIZE) return
        room.size = msg.size
        broadcast(room, { type: 'resize', size: msg.size }, client.id)
        break
      }
    }
  }

  wss.on('connection', (socket, req) => {
    const url = new URL(req.url ?? '/', 'http://localhost')

    const user = verifyToken(url.searchParams.get('token') ?? '', secret)
    if (!user) return socket.close(CLOSE_NOT_AUTHENTICATED, 'NOT_AUTHENTICATED')

    const pictureId = url.searchParams.get('picture') ?? ''
    let room = rooms.get(pictureId)
    if (!room) {
      const picture = repo.getPicture(pictureId)
      if (!picture) return socket.close(CLOSE_NO_SUCH_ENTITY, 'NO_SUCH_ENTITY')
      room = buildRoom(picture.picture_data)
      rooms.set(pictureId, room)
    }
    const joined = room

    const client: Client = { id: randomUUID(), user, socket, alive: true }

    // novi klijent dobija trenutno stanje i spisak ostalih
    send(client, {
      type: 'sync',
      client_id: client.id,
      size: joined.size,
      full: joined.full,
      users: [...joined.clients.values()].map((c) => ({
        client_id: c.id,
        username: c.user.username,
      })),
    })
    broadcast(joined, { type: 'join', client_id: client.id, username: user.username })
    joined.clients.set(client.id, client)

    socket.on('pong', () => {
      client.alive = true
    })
    socket.on('message', (data, isBinary) => {
      if (!isBinary) handleMessage(joined, client, data.toString())
    })
    socket.on('close', () => {
      joined.clients.delete(client.id)
      broadcast(joined, { type: 'leave', client_id: client.id })
      if (joined.clients.size === 0) rooms.delete(pictureId) // soba nestaje kad ostane prazna
    })
    socket.on('error', () => socket.terminate())
  })

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost')
    if (pathname !== WS_PATH) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
  })

  // ping na 30s: proxy-ji (npr. Codespaces) gase neaktivne veze, a ovako
  // se i "mrtvi" klijenti uklone iz sobe
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room.clients.values()) {
        if (!client.alive) {
          client.socket.terminate()
          continue
        }
        client.alive = false
        client.socket.ping()
      }
    }
  }, 30_000)
  heartbeat.unref()

  return {
    close() {
      clearInterval(heartbeat)
      for (const client of wss.clients) client.terminate()
      wss.close()
    },
  }
}