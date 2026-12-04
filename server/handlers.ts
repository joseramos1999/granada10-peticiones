import { CLUB } from '../shared/config'
import type { EstadoResponse, PeticionError, PeticionResponse, RankingResponse, Track } from '../shared/types'
import { DeezerError, getTrack, searchTracks } from './deezer'
import { getNightStatus } from './schedule'
import { isBlocked, type Store } from './store'

export interface Deps {
  store: Store
  now?: () => number
  forceOpen?: boolean
  search?: (q: string) => Promise<Track[]>
  lookup?: (id: string) => Promise<Track | null>
}

const COOKIE = 'g10d'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const cooldownMs = CLUB.cooldownMinutes * 60_000

/** Identificador anónimo del móvil, en una cookie técnica que pone el servidor. */
function device(req: Request): { id: string; isNew: boolean } {
  const cookie = req.headers.get('cookie') ?? ''
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))
  if (m && UUID.test(m[1])) return { id: m[1], isNew: false }
  return { id: crypto.randomUUID(), isNew: true }
}

function json(body: unknown, status: number, dev: { id: string; isNew: boolean } | null, req: Request, extra: HeadersInit = {}) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra })
  if (dev?.isNew) {
    const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : ''
    headers.append('set-cookie', `${COOKIE}=${dev.id}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`)
  }
  return new Response(JSON.stringify(body), { status, headers })
}

/** Atiende /api/*. Devuelve null si la ruta no es de la API. */
export async function handleApi(req: Request, deps: Deps): Promise<Response | null> {
  const url = new URL(req.url)
  if (!url.pathname.startsWith('/api/')) return null
  const route = url.pathname.slice(5).replace(/\/$/, '')
  const now = (deps.now ?? Date.now)()
  const night = getNightStatus(new Date(now), { forceOpen: deps.forceOpen })
  const search = deps.search ?? searchTracks
  const lookup = deps.lookup ?? getTrack

  try {
    if (route === 'estado' && req.method === 'GET') {
      const dev = device(req)
      const state = night.open && night.nightId
        ? await deps.store.deviceState(night.nightId, dev.id, now, cooldownMs)
        : { cooldownEndsAt: null, requested: [] }
      const body: EstadoResponse = { ...night, ...state, serverNow: now, cooldownMinutes: CLUB.cooldownMinutes }
      return json(body, 200, dev, req)
    }

    if (route === 'ranking' && req.method === 'GET') {
      const entries = night.nightId ? await deps.store.ranking(night.nightId, 50) : []
      const body: RankingResponse = { nightId: night.nightId, entries }
      return json(body, 200, null, req, { 'cache-control': 'public, max-age=5' })
    }

    if (route === 'buscar' && req.method === 'GET') {
      const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100)
      if (q.length < 2) return json({ tracks: [] }, 200, null, req)
      const [tracks, list] = await Promise.all([search(q), deps.store.blacklist()])
      return json({ tracks: tracks.filter((t) => !isBlocked(t, list)) }, 200, null, req, { 'cache-control': 'public, max-age=300' })
    }

    if (route === 'peticion' && req.method === 'POST') {
      const dev = device(req)
      const fail = (error: PeticionError, status: number, extra: Partial<PeticionResponse> = {}) =>
        json({ ok: false, error, ...extra } satisfies PeticionResponse, status, dev, req)

      if (!night.open || !night.nightId) return fail('closed', 403)
      const body = (await req.json().catch(() => null)) as { trackId?: unknown } | null
      const trackId = typeof body?.trackId === 'string' || typeof body?.trackId === 'number' ? String(body.trackId) : ''
      if (!/^\d{1,15}$/.test(trackId)) return fail('bad_request', 400)

      const track = await lookup(trackId)
      if (!track) return fail('not_found', 404)
      if (isBlocked(track, await deps.store.blacklist())) return fail('blocked', 422)

      const result = await deps.store.addRequest(night.nightId, dev.id, track, now, cooldownMs)
      if (!result.ok) return fail(result.reason, result.reason === 'cooldown' ? 429 : 409, { cooldownEndsAt: result.cooldownEndsAt })
      return json({ ok: true, track, cooldownEndsAt: result.cooldownEndsAt } satisfies PeticionResponse, 200, dev, req)
    }

    return json({ error: 'not_found' }, 404, null, req)
  } catch (e) {
    if (e instanceof DeezerError) return json({ ok: false, error: 'upstream' }, 502, null, req)
    console.error(e)
    return json({ ok: false, error: 'server' }, 500, null, req)
  }
}
