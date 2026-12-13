import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'
import { attachCollab } from '../src/ws.ts'

let server: Server
let collab: ReturnType<typeof attachCollab>
let port: number

before(async () => {
  const db = openDb(':memory:')
  server = createServer(createApp(db, 'test-secret'))
  collab = attachCollab(server, db, 'test-secret')
  await new Promise<void>((r) => server.listen(0, r))
  port = (server.address() as AddressInfo).port
})
after(() => {
  collab.close()
  server.close()
})

async function api(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(`http://localhost:${port}/api${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  return (await res.json()) as any
}

async function makeUser(name: string) {
  await api('POST', '/auth/register', { username: name, password: 'password123' })
  const r = await api('POST', '/auth/login', { username: name, password: 'password123' })
  return { token: r.token as string, id: r.user_id as string }
}

const grid = (n: number, color = '#ffffff') => Array.from({ length: n }, () => Array(n).fill(color))

// Mali klijent: pamti poruke i dozvoljava "sačekaj poruku tipa X"
function connect(pictureId: string, token: string) {
  const ws = new WebSocket(`ws://localhost:${port}/api/ws?picture=${pictureId}&token=${token}`)
  const inbox: any[] = []
  let wake: (() => void) | null = null
  let closeCode: number | null = null
  ws.onmessage = (e) => {
    inbox.push(JSON.parse(String(e.data)))
    wake?.()
  }
  ws.onclose = (e) => {
    closeCode = e.code
    wake?.()
  }
  return {
    ws,
    async next(type: string, ms = 2000): Promise<any> {
      const deadline = Date.now() + ms
      for (;;) {
        const i = inbox.findIndex((m) => m.type === type)
        if (i >= 0) return inbox.splice(i, 1)[0]
        const left = deadline - Date.now()
        if (left <= 0) throw new Error(`timeout: nema poruke '${type}'`)
        await new Promise<void>((r) => {
          wake = r
          setTimeout(r, left)
        })
      }
    },
    // proverava da poruka tog tipa NE stiže
    async none(type: string, ms = 150) {
      await new Promise((r) => setTimeout(r, ms))
      assert.equal(inbox.some((m) => m.type === type), false, `neočekivana poruka '${type}'`)
    },
    send: (msg: unknown) => ws.send(JSON.stringify(msg)),
    async closed(ms = 2000) {
      const deadline = Date.now() + ms
      while (closeCode === null && Date.now() < deadline) {
        await new Promise<void>((r) => {
          wake = r
          setTimeout(r, 50)
        })
      }
      return closeCode
    },
    close: () => ws.close(),
  }
}

describe('kolaborativno crtanje', () => {
  test('bez tokena / sa nepostojećim crtežom veza se zatvara', async () => {
    const u = await makeUser('ws_auth')
    const pic = (await api('POST', '/pictures', { name: 'x', picture_data: grid(2) }, u.token)).picture_id

    assert.equal(await connect(pic, 'lazni.token.ovde').closed(), 4401)
    assert.equal(await connect(pic, '').closed(), 4401)
    assert.equal(await connect('00000000-0000-4000-8000-000000000000', u.token).closed(), 4404)
  })

  test('sync, join, paint, cursor, resize, leave', async () => {
    const a = await makeUser('ws_a')
    const b = await makeUser('ws_b')
    const pic = (await api('POST', '/pictures', { name: 'zajedno', picture_data: grid(4, '#112233') }, a.token))
      .picture_id

    // A ulazi: dobija stanje iz baze (4x4, dopunjeno do 24x24)
    const A = connect(pic, a.token)
    const syncA = await A.next('sync')
    assert.equal(syncA.size, 4)
    assert.equal(syncA.full.length, 24)
    assert.equal(syncA.full[3][3], '#112233')
    assert.equal(syncA.full[4][4], '#ffffff')
    assert.deepEqual(syncA.users, [])

    // B ulazi: vidi A-a, a A vidi B-a
    const B = connect(pic, b.token)
    const syncB = await B.next('sync')
    assert.deepEqual(syncB.users, [{ client_id: syncA.client_id, username: 'ws_a' }])
    const join = await A.next('join')
    assert.deepEqual(join, { type: 'join', client_id: syncB.client_id, username: 'ws_b' })

    // paint stiže drugome, ali ne pošiljaocu
    A.send({ type: 'paint', x: 1, y: 2, color: '#ff0000' })
    assert.deepEqual(await B.next('paint'), { type: 'paint', x: 1, y: 2, color: '#ff0000' })
    await A.none('paint')

    // kursor
    B.send({ type: 'cursor', x: 3, y: 0 })
    assert.deepEqual(await A.next('cursor'), { type: 'cursor', client_id: syncB.client_id, x: 3, y: 0 })
    B.send({ type: 'cursor', x: null, y: null })
    assert.equal((await A.next('cursor')).x, null)

    // resize
    B.send({ type: 'resize', size: 8 })
    assert.deepEqual(await A.next('resize'), { type: 'resize', size: 8 })

    // neispravne poruke se ignorišu i ne kvare vezu
    B.ws.send('ovo nije json')
    B.send({ type: 'paint', x: 99, y: 0, color: '#000' })      // van opsega
    B.send({ type: 'paint', x: 0, y: 0, color: 'red' })        // loša boja
    B.send({ type: 'paint', x: 0, y: 8, color: '#000' })       // van trenutne veličine (8)
    B.send({ type: 'resize', size: 25 })
    B.send({ type: 'nesto', x: 1 })
    B.send({ type: 'paint', x: 7, y: 7, color: '#abc' })       // ovo je ispravno
    const ok = await A.next('paint')
    assert.deepEqual(ok, { type: 'paint', x: 7, y: 7, color: '#abc' })
    await A.none('paint')
    await A.none('resize')

    // novi klijent dobija sve izmene iz sobe, a baza je netaknuta
    const c = await makeUser('ws_c')
    const C = connect(pic, c.token)
    const syncC = await C.next('sync')
    assert.equal(syncC.size, 8)
    assert.equal(syncC.full[1][2], '#ff0000')
    assert.equal(syncC.full[7][7], '#abc')
    assert.equal(syncC.users.length, 2)
    const inDb = (await api('GET', `/pictures/${pic}`)).picture
    assert.deepEqual(inDb.picture_data, grid(4, '#112233'))

    // leave
    B.close()
    assert.deepEqual(await A.next('leave'), { type: 'leave', client_id: syncB.client_id })

    // kad svi izađu, soba nestaje i sledeći ulazak čita bazu
    A.close()
    C.close()
    await A.closed()
    await C.closed()
    await new Promise((r) => setTimeout(r, 100))
    const D = connect(pic, a.token)
    const syncD = await D.next('sync')
    assert.equal(syncD.size, 4)
    assert.equal(syncD.full[1][2], '#112233')
    D.close()
  })

  test('autor sačuva REST-om ono što je u sobi', async () => {
    const a = await makeUser('ws_author')
    const pic = (await api('POST', '/pictures', { name: 'save', picture_data: grid(2) }, a.token)).picture_id
    const A = connect(pic, a.token)
    await A.next('sync')
    const saved = grid(2)
    saved[0]![1] = '#00ff00'
    assert.deepEqual(await api('PATCH', `/pictures/${pic}`, { picture_data: saved }, a.token), { failed: false })
    assert.deepEqual((await api('GET', `/pictures/${pic}`)).picture.picture_data, saved)
    A.close()
  })
})