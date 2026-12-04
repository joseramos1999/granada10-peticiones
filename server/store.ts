import { songKey } from '../shared/song'
import type { BlacklistEntry, DeviceState, NightActivity, RankingEntry, StatsResponse, Track } from '../shared/types'

export interface Blacklist {
  songKeys: string[]
  artists: string[] // nombres en minúsculas
}

export type AddResult =
  | { ok: true; cooldownEndsAt: number }
  | { ok: false; reason: 'cooldown'; cooldownEndsAt: number }
  | { ok: false; reason: 'duplicate'; cooldownEndsAt: number | null }

export type Stats = Omit<StatsResponse, 'desde' | 'hasta'>

/**
 * Almacenamiento de peticiones: Supabase en producción (server/supabase.ts),
 * memoria del proceso en desarrollo y pruebas.
 */
export interface Store {
  deviceState(nightId: string, deviceId: string, now: number, cooldownMs: number): Promise<DeviceState>
  /** Comprueba espera y duplicados y guarda la petición, todo de una vez. */
  addRequest(nightId: string, deviceId: string, track: Track, now: number, cooldownMs: number): Promise<AddResult>
  ranking(nightId: string, limit: number): Promise<RankingEntry[]>
  activity(nightId: string, recent: number): Promise<NightActivity>
  stats(desde: string, hasta: string, top: number): Promise<Stats>
  blacklistEntries(): Promise<BlacklistEntry[]>
  addBlacklist(e: Omit<BlacklistEntry, 'id'>): Promise<void>
  removeBlacklist(id: string): Promise<void>
}

export async function loadBlacklist(store: Store): Promise<Blacklist> {
  const entries = await store.blacklistEntries()
  return {
    songKeys: entries.filter((e) => e.tipo === 'cancion').map((e) => e.valor),
    artists: entries.filter((e) => e.tipo === 'artista').map((e) => e.valor),
  }
}

export function isBlocked(track: Track, list: Blacklist): boolean {
  if (list.songKeys.includes(songKey(track))) return true
  const artist = track.artist.toLowerCase()
  return list.artists.some((a) => a && artist.includes(a))
}

export interface Row { nightId: string; deviceId: string; key: string; track: Track; at: number }

function group(rows: Row[]) {
  const by = new Map<string, RankingEntry & { first: number; nightSet: Set<string> }>()
  for (const r of rows) {
    const e = by.get(r.key)
    if (e) {
      e.count++
      e.nightSet.add(r.nightId)
    } else by.set(r.key, { ...r.track, key: r.key, count: 1, first: r.at, nightSet: new Set([r.nightId]) })
  }
  return [...by.values()].sort((a, b) => b.count - a.count || a.first - b.first)
}

export class MemoryStore implements Store {
  rows: Row[] = []
  list: BlacklistEntry[] = []
  private nextId = 1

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
    return group(this.rows.filter((r) => r.nightId === nightId))
      .slice(0, limit)
      .map(({ first: _f, nightSet: _n, ...e }) => e)
  }

  async activity(nightId: string, recent: number): Promise<NightActivity> {
    const rows = this.rows.filter((r) => r.nightId === nightId)
    return {
      total: rows.length,
      devices: new Set(rows.map((r) => r.deviceId)).size,
      recent: [...rows].sort((a, b) => b.at - a.at).slice(0, recent).map((r) => ({ ...r.track, key: r.key, at: r.at })),
    }
  }

  async stats(desde: string, hasta: string, top: number): Promise<Stats> {
    const rows = this.rows.filter((r) => r.nightId >= desde && r.nightId <= hasta)
    const nights = new Map<string, Row[]>()
    for (const r of rows) nights.set(r.nightId, [...(nights.get(r.nightId) ?? []), r])
    return {
      total: rows.length,
      nights: [...nights.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([nightId, rs]) => ({ nightId, total: rs.length, devices: new Set(rs.map((r) => r.deviceId)).size })),
      top: group(rows)
        .slice(0, top)
        .map(({ first: _f, nightSet, ...e }) => ({ ...e, nights: nightSet.size })),
    }
  }

  async blacklistEntries() {
    return [...this.list].reverse()
  }

  async addBlacklist(e: Omit<BlacklistEntry, 'id'>) {
    if (!this.list.some((x) => x.tipo === e.tipo && x.valor === e.valor)) this.list.push({ ...e, id: String(this.nextId++) })
  }

  async removeBlacklist(id: string) {
    this.list = this.list.filter((e) => e.id !== id)
  }
}
