import { beforeEach, describe, expect, it } from 'vitest'
import type { Track } from '../shared/types'
import { handleApi } from './handlers'
import { MemoryStore } from './store'

const tracks: Record<string, Track> = {
  '1': { id: '1', title: 'Uno', artist: 'Artista A', cover: '', duration: 200 },
  '2': { id: '2', title: 'Dos', artist: 'Artista B', cover: '', duration: 200 },
  '3': { id: '3', title: 'Tres', artist: 'Vetado', cover: '', duration: 200 },
  '4': { id: '4', title: 'Uno (Remastered 2011)', artist: 'Artista A', cover: '', duration: 200 },
}
// Viernes 4 dic 2026, 01:00 en Madrid: abierto.
const OPEN = Date.parse('2026-12-04T00:00:00Z')
const CLOSED = Date.parse('2026-12-04T12:00:00Z')

let store: MemoryStore
let clock: number
const deps = () => ({ store, now: () => clock, lookup: async (id: string) => tracks[id] ?? null, search: async () => Object.values(tracks) })

async function call(path: string, init: RequestInit & { device?: string } = {}) {
  const headers = new Headers(init.headers)
  if (init.device) headers.set('cookie', `g10d=${init.device}`)
  const res = (await handleApi(new Request('https://x.test/api/' + path, { ...init, headers }), deps()))!
  return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie') }
}
const pedir = (trackId: string, device: string) =>
  call('peticion', { method: 'POST', body: JSON.stringify({ trackId }), device })

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

beforeEach(() => {
  store = new MemoryStore()
  store.list = { trackIds: [], artists: ['vetado'] }
  clock = OPEN
})

describe('API', () => {
  it('asigna una cookie de dispositivo la primera vez', async () => {
    const r = await call('estado')
    expect(r.body.open).toBe(true)
    expect(r.cookie).toMatch(/^g10d=[0-9a-f-]{36}; .*HttpOnly.*Secure/)
  })

  it('acepta una petición y obliga a esperar 10 minutos', async () => {
    expect((await pedir('1', A)).status).toBe(200)
    clock += 9 * 60_000
    const r = await pedir('2', A)
    expect(r.status).toBe(429)
    expect(r.body.cooldownEndsAt).toBe(OPEN + 10 * 60_000)
    clock = OPEN + 10 * 60_000
    expect((await pedir('2', A)).status).toBe(200)
  })

  it('no deja pedir la misma canción dos veces en la noche', async () => {
    await pedir('1', A)
    clock += 60 * 60_000
    expect((await pedir('1', A)).body.error).toBe('duplicate')
    // la misma canción con otro id de Deezer también cuenta como repetida
    expect((await pedir('4', A)).body.error).toBe('duplicate')
  })

  it('suma en el ranking las distintas versiones de una canción', async () => {
    await pedir('1', A)
    await pedir('4', B)
    const r = await call('ranking')
    expect(r.body.entries).toHaveLength(1)
    expect(r.body.entries[0]).toMatchObject({ id: '1', count: 2 })
  })

  it('ordena el ranking por número de peticiones', async () => {
    await pedir('2', A)
    await pedir('1', B)
    await pedir('1', '33333333-3333-4333-8333-333333333333')
    const r = await call('ranking')
    expect(r.body.entries.map((e: { id: string; count: number }) => [e.id, e.count])).toEqual([['1', 2], ['2', 1]])
  })

  it('rechaza canciones de la lista negra, también en la búsqueda', async () => {
    expect((await pedir('3', A)).body.error).toBe('blocked')
    const r = await call('buscar?q=te')
    expect(r.body.tracks.map((t: Track) => t.id)).toEqual(['1', '2', '4'])
  })

  it('cierra fuera de horario y muestra el ranking de la última noche', async () => {
    await pedir('1', A)
    clock = CLOSED
    expect((await pedir('2', B)).body.error).toBe('closed')
    const r = await call('ranking')
    expect(r.body.nightId).toBe('2026-12-03')
    expect(r.body.entries).toHaveLength(1)
  })

  it('ignora ids que no son de Deezer', async () => {
    expect((await pedir('<script>', A)).status).toBe(400)
    expect((await pedir('999', A)).status).toBe(404)
  })
})
