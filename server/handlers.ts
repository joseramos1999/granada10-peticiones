import { CLUB } from '../shared/config'
import { songKey } from '../shared/song'
import type {
  DjResponse, EstadoResponse, PeticionError, PeticionResponse, RankingResponse, StatsResponse, Track,
} from '../shared/types'
import { checkPassword, clearCookie, isLoggedIn, sessionCookie } from './auth'
import { DeezerError, getTrack, searchTracks } from './deezer'
import { getNightStatus } from './schedule'
import { isBlocked, loadBlacklist, type Store } from './store'

export interface Deps {
  store: Store
  /** Contraseña del panel de DJs (/dj y /ajustes). Sin ella, el panel está desactivado. */
  panelPassword?: string
  now?: () => number
  forceOpen?: boolean
  search?: (q: string) => Promise<Track[]>
  lookup?: (id: string) => Promise<Track | null>
}

const COOKIE = 'g10d'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const cooldownMs = CLUB.cooldownMinutes * 60_000

type Device = { id: string; isNew: boolean }

/** Identificador anónimo del móvil, en una cookie técnica que pone el servidor. */
function device(req: Request): Device {
  const m = (req.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))
  if (m && UUID.test(m[1])) return { id: m[1], isNew: false }
  return { id: crypto.randomUUID(), isNew: true }
}

const isHttps = (req: Request) => new URL(req.url).protocol === 'https:'

function json(body: unknown, status: number, req: Request, opts: { device?: Device; headers?: HeadersInit; cookie?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...opts.headers })
  if (opts.device?.isNew) {
    headers.append('set-cookie', `${COOKIE}=${opts.device.id}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${isHttps(req) ? '; Secure' : ''}`)
  }
  if (opts.cookie) headers.append('set-cookie', opts.cookie)
  return new Response(JSON.stringify(body), { status, headers })
}

const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10)

/** Atiende /api/*. Devuelve null si la ruta no es de la API. */
export async function handleApi(req: Request, deps: Deps): Promise<Response | null> {
  const url = new URL(req.url)
  if (!url.pathname.startsWith('/api/')) return null
  const route = url.pathname.slice(5).replace(/\/$/, '')
  const now = (deps.now ?? Date.now)()
  const night = getNightStatus(new Date(now), { forceOpen: deps.forceOpen })
  const search = deps.search ?? searchTracks
  const lookup = deps.lookup ?? getTrack
  const { store } = deps

  /** Ranking sin canciones de la lista negra (por si se vetan después de pedirlas). */
  async function ranking(nightId: string, limit: number) {
    const [entries, list] = await Promise.all([store.ranking(nightId, limit + 20), loadBlacklist(store)])
    return entries.filter((e) => !isBlocked(e, list)).slice(0, limit)
  }

  try {
    // ---- Público ---------------------------------------------------------
    if (route === 'estado' && req.method === 'GET') {
      const dev = device(req)
      const state = night.open && night.nightId
        ? await store.deviceState(night.nightId, dev.id, now, cooldownMs)
        : { cooldownEndsAt: null, requested: [] }
      const body: EstadoResponse = { ...night, ...state, serverNow: now, cooldownMinutes: CLUB.cooldownMinutes }
      return json(body, 200, req, { device: dev })
    }

    if (route === 'ranking' && req.method === 'GET') {
      const body: RankingResponse = { nightId: night.nightId, entries: night.nightId ? await ranking(night.nightId, 50) : [] }
      return json(body, 200, req, { headers: { 'cache-control': 'public, max-age=5' } })
    }

    if (route === 'buscar' && req.method === 'GET') {
      const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100)
      if (q.length < 2) return json({ tracks: [] }, 200, req)
      const [tracks, list] = await Promise.all([search(q), loadBlacklist(store)])
      return json({ tracks: tracks.filter((t) => !isBlocked(t, list)) }, 200, req, { headers: { 'cache-control': 'public, max-age=300' } })
    }

    if (route === 'peticion' && req.method === 'POST') {
      const dev = device(req)
      const fail = (error: PeticionError, status: number, extra: Partial<PeticionResponse> = {}) =>
        json({ ok: false, error, ...extra } satisfies PeticionResponse, status, req, { device: dev })

      if (!night.open || !night.nightId) return fail('closed', 403)
      const body = (await req.json().catch(() => null)) as { trackId?: unknown } | null
      const trackId = typeof body?.trackId === 'string' || typeof body?.trackId === 'number' ? String(body.trackId) : ''
      if (!/^\d{1,15}$/.test(trackId)) return fail('bad_request', 400)

      const track = await lookup(trackId)
      if (!track) return fail('not_found', 404)
      if (isBlocked(track, await loadBlacklist(store))) return fail('blocked', 422)

      const result = await store.addRequest(night.nightId, dev.id, track, now, cooldownMs)
      if (!result.ok) return fail(result.reason, result.reason === 'cooldown' ? 429 : 409, { cooldownEndsAt: result.cooldownEndsAt })
      return json({ ok: true, track, cooldownEndsAt: result.cooldownEndsAt } satisfies PeticionResponse, 200, req, { device: dev })
    }

    // ---- Panel de DJs ----------------------------------------------------
    if (route.startsWith('panel/')) {
      const password = deps.panelPassword
      if (!password) return json({ error: 'panel_disabled' }, 503, req)
      const action = route.slice(6)

      // Las escrituras deben ser JSON del propio sitio (protección CSRF además de SameSite=Strict).
      if (req.method !== 'GET' && !req.headers.get('content-type')?.includes('application/json')) {
        return json({ error: 'bad_request' }, 415, req)
      }

      if (action === 'login' && req.method === 'POST') {
        const body = (await req.json().catch(() => null)) as { password?: unknown } | null
        if (typeof body?.password !== 'string' || !(await checkPassword(body.password, password))) {
          await new Promise((r) => setTimeout(r, 700)) // frena los intentos a ciegas
          return json({ error: 'wrong_password' }, 401, req)
        }
        return json({ ok: true }, 200, req, { cookie: await sessionCookie(password, now, isHttps(req)) })
      }
      if (action === 'logout' && req.method === 'POST') return json({ ok: true }, 200, req, { cookie: clearCookie })

      if (!(await isLoggedIn(req, password, now))) return json({ error: 'unauthorized' }, 401, req)

      if (action === 'noche' && req.method === 'GET') {
        const nightId = night.nightId
        const [entries, activity] = nightId
          ? await Promise.all([ranking(nightId, 50), store.activity(nightId, 12)])
          : [[], { total: 0, devices: 0, recent: [] }]
        const body: DjResponse = { ...night, ...activity, ranking: entries, serverNow: now }
        return json(body, 200, req)
      }

      if (action === 'lista-negra') {
        if (req.method === 'GET') return json({ entries: await store.blacklistEntries() }, 200, req)
        if (req.method === 'DELETE') {
          await store.removeBlacklist(url.searchParams.get('id') ?? '')
          return json({ ok: true }, 200, req)
        }
        if (req.method === 'POST') {
          const body = (await req.json().catch(() => null)) as { tipo?: unknown; trackId?: unknown; artista?: unknown } | null
          if (body?.tipo === 'cancion' && typeof body.trackId === 'string' && /^\d{1,15}$/.test(body.trackId)) {
            const track = await lookup(body.trackId)
            if (!track) return json({ error: 'not_found' }, 404, req)
            await store.addBlacklist({ tipo: 'cancion', valor: songKey(track), etiqueta: `${track.title} — ${track.artist}` })
            return json({ ok: true }, 200, req)
          }
          if (body?.tipo === 'artista' && typeof body.artista === 'string') {
            const name = body.artista.trim().slice(0, 80)
            if (name.length < 2) return json({ error: 'bad_request' }, 400, req)
            await store.addBlacklist({ tipo: 'artista', valor: name.toLowerCase(), etiqueta: name })
            return json({ ok: true }, 200, req)
          }
          return json({ error: 'bad_request' }, 400, req)
        }
      }

      if (action === 'estadisticas' && req.method === 'GET') {
        const dias = Number(url.searchParams.get('dias') ?? 30)
        const hasta = isoDay(now)
        const desde = dias > 0 ? isoDay(now - dias * 86_400_000) : '2000-01-01'
        const body: StatsResponse = { desde, hasta, ...(await store.stats(desde, hasta, 25)) }
        return json(body, 200, req)
      }
    }

    return json({ error: 'not_found' }, 404, req)
  } catch (e) {
    if (e instanceof DeezerError) return json({ ok: false, error: 'upstream' }, 502, req)
    console.error(e)
    return json({ ok: false, error: 'server' }, 500, req)
  }
}
