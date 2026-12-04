import { rerank } from '../shared/song'
import type { Track } from '../shared/types'

let API = 'https://api.deezer.com'

/** Solo para pruebas locales: redirige las llamadas a Deezer. */
export function setDeezerBase(url: string) {
  API = url.replace(/\/$/, '')
}
const TTL = 10 * 60_000

interface DeezerTrack {
  id: number
  readable?: boolean
  title: string
  duration: number
  artist: { name: string }
  album: { cover_medium?: string; cover?: string }
}

const cache = new Map<string, { at: number; value: unknown }>()

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.value as T
  const value = await load()
  cache.set(key, { at: Date.now(), value })
  if (cache.size > 2000) cache.delete(cache.keys().next().value!)
  return value
}

export class DeezerError extends Error {}

async function get<T>(path: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(API + path, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000) })
  } catch (e) {
    throw new DeezerError(`Deezer no responde: ${(e as Error).message}`)
  }
  if (!res.ok) throw new DeezerError(`Deezer HTTP ${res.status}`)
  const body = (await res.json()) as T & { error?: { message?: string } }
  if (body && typeof body === 'object' && 'error' in body && body.error) {
    throw new DeezerError(`Deezer: ${body.error.message ?? 'error'}`)
  }
  return body
}

function toTrack(t: DeezerTrack): Track {
  return {
    id: String(t.id),
    title: t.title,
    artist: t.artist?.name ?? '',
    cover: t.album?.cover_medium ?? t.album?.cover ?? '',
    duration: t.duration,
  }
}

export function searchTracks(q: string): Promise<Track[]> {
  const query = q.trim().toLowerCase()
  return cached(`s:${query}`, async () => {
    const body = await get<{ data: DeezerTrack[] }>(`/search?q=${encodeURIComponent(query)}&limit=25`)
    return rerank(query, (body.data ?? []).filter((t) => t.readable !== false).map(toTrack))
  })
}

/** Datos oficiales de una canción: nunca nos fiamos del título que mande el móvil. */
export function getTrack(id: string): Promise<Track | null> {
  return cached(`t:${id}`, async () => {
    try {
      return toTrack(await get<DeezerTrack>(`/track/${encodeURIComponent(id)}`))
    } catch (e) {
      if (e instanceof DeezerError && /no data|not found/i.test(e.message)) return null
      throw e
    }
  })
}
