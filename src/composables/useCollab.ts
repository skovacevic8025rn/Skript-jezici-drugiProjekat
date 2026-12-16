import { computed, onUnmounted, ref, watch, type Ref } from 'vue'
import { BASE_URL } from '../api/auth'
import { useAuthStore } from '../stores/auth'
import { useDrawingStore } from '../stores/drawing'

// Tudji kursor: ćelija iznad koje je miš drugog korisnika
export interface RemoteCursor {
  clientId: string
  username: string
  x: number
  y: number
  color: string
}

export type CollabStatus = 'offline' | 'connecting' | 'connected'

// Server zatvara vezu ovim kodovima kada je token neispravan / crtež ne postoji;
// tada nema smisla pokušavati ponovo.
const CLOSE_NOT_AUTHENTICATED = 4401
const CLOSE_NO_SUCH_ENTITY = 4404

const MAX_RETRIES = 8
const CURSOR_INTERVAL_MS = 40

// Svakom klijentu dajemo stabilnu boju iz njegovog id-ja
function colorFor(id: string) {
  let hash = 0
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return `hsl(${hash % 360} 85% 60%)`
}

// http://host:3000/api -> ws://host:3000/api/ws ; relativno '/api' -> ws(s)://<ovaj host>/api/ws
function wsUrl(pictureId: string, token: string) {
  const base = BASE_URL.startsWith('/') ? location.origin + BASE_URL : BASE_URL
  const url = new URL(`${base.replace(/\/+$/, '')}/ws`)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('picture', pictureId)
  url.searchParams.set('token', token)
  return url.toString()
}

// Povezuje stranicu crteža sa sobom na serveru.
// - pictureId: id crteža iz rute (undefined na /new -> nema kolaboracije)
// - ready: true kad je crtež učitan, da sync iz sobe ne bi pregazio REST učitavanje
export function useCollab(pictureId: Ref<string | undefined>, ready: Ref<boolean>) {
  const auth = useAuthStore()
  const store = useDrawingStore()

  const status = ref<CollabStatus>('offline')
  const peers = ref<Record<string, string>>({})          // clientId -> username
  const cursorMap = ref<Record<string, RemoteCursor>>({})

  let socket: WebSocket | null = null
  let retries = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  const isOpen = () => socket?.readyState === WebSocket.OPEN

  function send(msg: unknown) {
    if (isOpen()) socket!.send(JSON.stringify(msg))
  }

  // ---------- poruke od servera ----------
  function onMessage(msg: any) {
    switch (msg.type) {
      case 'sync':
        store.setState(msg.size, msg.full)
        peers.value = Object.fromEntries(
          (msg.users as { client_id: string; username: string }[]).map((u) => [u.client_id, u.username]),
        )
        cursorMap.value = {}
        break
      case 'join':
        peers.value = { ...peers.value, [msg.client_id]: msg.username }
        break
      case 'leave': {
        const { [msg.client_id]: _p, ...restPeers } = peers.value
        const { [msg.client_id]: _c, ...restCursors } = cursorMap.value
        peers.value = restPeers
        cursorMap.value = restCursors
        break
      }
      case 'cursor': {
        const username = peers.value[msg.client_id]
        if (!username) return
        if (msg.x === null || msg.y === null) {
          const { [msg.client_id]: _c, ...rest } = cursorMap.value
          cursorMap.value = rest
        } else {
          cursorMap.value = {
            ...cursorMap.value,
            [msg.client_id]: {
              clientId: msg.client_id,
              username,
              x: msg.x,
              y: msg.y,
              color: colorFor(msg.client_id),
            },
          }
        }
        break
      }
      case 'paint':
        store.setCell(msg.x, msg.y, msg.color)
        break
      case 'resize':
        store.applySize(msg.size)
        break
    }
  }

  // ---------- veza ----------
  function connect() {
    disconnect()
    const id = pictureId.value
    const token = auth.token
    if (!id || !token) return

    status.value = 'connecting'
    const ws = new WebSocket(wsUrl(id, token))
    socket = ws

    ws.onopen = () => {
      retries = 0
      status.value = 'connected'
    }
    ws.onmessage = (e) => {
      try {
        onMessage(JSON.parse(e.data))
      } catch {
        /* ignorišemo pokvarene poruke */
      }
    }
    ws.onclose = (e) => {
      if (socket !== ws) return // ovu vezu smo mi sami zamenili / zatvorili
      socket = null
      status.value = 'offline'
      peers.value = {}
      cursorMap.value = {}

      const fatal = e.code === CLOSE_NOT_AUTHENTICATED || e.code === CLOSE_NO_SUCH_ENTITY
      if (fatal || retries >= MAX_RETRIES) return
      // ponovo povezivanje: 1s, 2s, 4s ... najviše 10s
      retryTimer = setTimeout(connect, Math.min(1000 * 2 ** retries, 10_000))
      retries++
    }
  }

  function disconnect() {
    clearTimeout(retryTimer)
    const ws = socket
    socket = null
    ws?.close()
    status.value = 'offline'
    peers.value = {}
    cursorMap.value = {}
  }

  // povezujemo se samo na postojeći crtež, kad je ulogovan korisnik i crtež učitan
  watch(
    [pictureId, ready, () => auth.token],
    () => {
      retries = 0
      if (pictureId.value && ready.value && auth.token) connect()
      else disconnect()
    },
    { immediate: true },
  )

  // ---------- lokalne izmene -> ostali ----------
  // Pinia javlja kad se pozove paint/resize, pa Canvas i ToolPanel ostaju nepromenjeni.
  // Tuđe izmene idu kroz setCell/applySize, koje ovde ne slušamo (nema vraćanja nazad).
  const stopActions = store.$onAction(({ name, args, after }) => {
    if (name === 'paint') {
      const [x, y] = args as [number, number]
      after(() => send({ type: 'paint', x, y, color: store.grid[x]?.[y] }))
    } else if (name === 'resize') {
      after(() => send({ type: 'resize', size: store.size }))
    }
  })

  // ---------- kursor (ne češće od jednom na 40 ms) ----------
  let lastSent = 0
  let cursorTimer: ReturnType<typeof setTimeout> | undefined
  let pendingCursor: { x: number; y: number } | null = null

  function flushCursor() {
    cursorTimer = undefined
    lastSent = Date.now()
    send({ type: 'cursor', x: pendingCursor?.x ?? null, y: pendingCursor?.y ?? null })
  }

  // null = miš je izašao sa platna
  function sendCursor(x: number | null, y: number | null) {
    pendingCursor = x === null || y === null ? null : { x, y }
    const wait = CURSOR_INTERVAL_MS - (Date.now() - lastSent)
    if (wait <= 0) {
      clearTimeout(cursorTimer)
      flushCursor()
    } else if (!cursorTimer) {
      cursorTimer = setTimeout(flushCursor, wait)
    }
  }

  onUnmounted(() => {
    stopActions()
    clearTimeout(cursorTimer)
    disconnect()
  })

  return {
    status,
    peerNames: computed(() => Object.values(peers.value)),
    cursors: computed(() => Object.values(cursorMap.value)),
    sendCursor,
  }
}