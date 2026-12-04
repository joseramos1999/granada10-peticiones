import { songKey } from '../shared/song'
import type { DeviceState, RankingEntry, Track } from '../shared/types'

export interface Blacklist {
  trackIds: string[]
  artists: string[] // nombres en minúsculas
}

export type AddResult =
  | { ok: true; cooldownEndsAt: number }
  | { ok: false; reason: 'cooldown'; cooldownEndsAt: number }
  | { ok: false; reason: 'duplicate'; cooldownEndsAt: number | null }

/**
 * Almacenamiento de peticiones. En producción será Supabase (Postgres);
 * en desarrollo usamos la memoria del proceso.
 */
export interface Store {
  deviceState(nightId: string, deviceId: string, now: number, cooldownMs: number): Promise<DeviceState>
  /** Comprueba espera y duplicados y guarda la petición, todo de una vez. */
  addRequest(nightId: string, deviceId: string, track: Track, now: number, cooldownMs: number): Promise<AddResult>
  ranking(nightId: string, limit: number): Promise<RankingEntry[]>
  blacklist(): Promise<Blacklist>
}

export interface Row { nightId: string; deviceId: string; key: string; track: Track; at: number }

export class MemoryStore implements Store {
  rows: Row[] = []
  list: Blacklist = { trackIds: [], artists: [] }

  async deviceState(nightId: string, deviceId: string, now: number, cooldownMs: number): Promise<DeviceState> {
    const mine = this.rows.filter((r) => r.nightId === nightId && r.deviceId === deviceId)
    const last = Math.max(0, ...mine.map((r) => r.at))
    const ends = last + cooldownMs
    return { cooldownEndsAt: last && ends > now ? ends : null, requested: mine.map((r) => r.key) }
  }

  async addRequest(nightId: string, deviceId: string, track: Track, now: number, cooldownMs: number): Promise<AddResult> {
    const state = await this.deviceState(nightId, deviceId, now, cooldownMs)
    const key = songKey(track)
    if (state.requested.includes(key)) return { ok: false, reason: 'duplicate', cooldownEndsAt: state.cooldownEndsAt }
    if (state.cooldownEndsAt) return { ok: false, reason: 'cooldown', cooldownEndsAt: state.cooldownEndsAt }
    this.rows.push({ nightId, deviceId, key, track, at: now })
    return { ok: true, cooldownEndsAt: now + cooldownMs }
  }

  async ranking(nightId: string, limit: number): Promise<RankingEntry[]> {
    const by = new Map<string, RankingEntry & { first: number }>()
    for (const r of this.rows) {
      if (r.nightId !== nightId) continue
      const e = by.get(r.key)
      if (e) e.count++
      else by.set(r.key, { ...r.track, key: r.key, count: 1, first: r.at })
    }
    return [...by.values()]
      .sort((a, b) => b.count - a.count || a.first - b.first)
      .slice(0, limit)
      .map(({ first: _f, ...e }) => e)
  }

  async blacklist() {
    return this.list
  }
}

export function isBlocked(track: Track, list: Blacklist): boolean {
  if (list.trackIds.includes(track.id)) return true
  const artist = track.artist.toLowerCase()
  return list.artists.some((a) => a && artist.includes(a))
}
