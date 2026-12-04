import { songKey } from '../shared/song'
import type { BlacklistEntry, DeviceState, NightActivity, RankingEntry, Track } from '../shared/types'
import type { AddResult, Stats, Store } from './store'

/** Fila de ranking_noche / estadisticas tal como la devuelve Postgres. */
interface SongRow {
  song_key: string
  track_id: string
  title: string
  artist: string
  cover: string
  duration: number
  count: number | string
  nights?: number | string
}

const toEntry = (r: SongRow): RankingEntry => ({
  key: r.song_key,
  id: r.track_id,
  title: r.title,
  artist: r.artist,
  cover: r.cover,
  duration: r.duration,
  count: Number(r.count),
})

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : null)
const iso = (t: number) => new Date(t).toISOString()

/**
 * Store en Supabase usando su API REST (PostgREST), sin librerías:
 * funciona igual en Cloudflare Workers que en Node.
 */
export class SupabaseStore implements Store {
  private base: string
  private key: string
  private cache = new Map<string, { at: number; value: unknown }>()

  constructor(url: string, secretKey: string) {
    this.base = url.replace(/\/$/, '') + '/rest/v1'
    this.key = secretKey
  }

  private headers(extra: Record<string, string> = {}): HeadersInit {
    const h: Record<string, string> = { apikey: this.key, 'content-type': 'application/json', ...extra }
    // Las claves antiguas (JWT) también van en Authorization; las nuevas (sb_secret_…) solo en apikey.
    if (this.key.startsWith('eyJ')) h.authorization = `Bearer ${this.key}`
    return h
  }

  private async req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(this.base + path, { ...init, headers: this.headers(init.headers as Record<string, string>) })
    const text = await res.text()
    if (!res.ok) throw new Error(`Supabase ${init.method ?? 'GET'} ${path.split('?')[0]}: ${res.status} ${text.slice(0, 300)}`)
    return (text ? JSON.parse(text) : null) as T
  }

  private rpc<T>(fn: string, args: Record<string, unknown>) {
    return this.req<T>(`/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })
  }

  /** Memoriza respuestas unos segundos para no repetir consultas cuando hay muchos móviles. */
  private async memo<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
    const hit = this.cache.get(key)
    if (hit && Date.now() - hit.at < ttl) return hit.value as T
    const value = await load()
    this.cache.set(key, { at: Date.now(), value })
    return value
  }

  async deviceState(nightId: string, deviceId: string, now: number, cooldownMs: number): Promise<DeviceState> {
    const r = await this.rpc<{ cooldown_ends_at: string | null; requested: string[] }>('estado_dispositivo', {
      p_night: nightId, p_device: deviceId, p_now: iso(now), p_cooldown_seconds: Math.round(cooldownMs / 1000),
    })
    return { cooldownEndsAt: ms(r.cooldown_ends_at), requested: r.requested ?? [] }
  }

  async addRequest(nightId: string, deviceId: string, track: Track, now: number, cooldownMs: number): Promise<AddResult> {
    const r = await this.rpc<{ ok: boolean; reason?: 'cooldown' | 'duplicate'; cooldown_ends_at: string | null }>('pedir_cancion', {
      p_night: nightId, p_device: deviceId, p_now: iso(now), p_cooldown_seconds: Math.round(cooldownMs / 1000),
      p_song_key: songKey(track), p_track_id: track.id, p_title: track.title, p_artist: track.artist,
      p_cover: track.cover, p_duration: track.duration,
    })
    this.cache.delete(`ranking:${nightId}`)
    const ends = ms(r.cooldown_ends_at)
    if (r.ok) return { ok: true, cooldownEndsAt: ends ?? now + cooldownMs }
    if (r.reason === 'cooldown') return { ok: false, reason: 'cooldown', cooldownEndsAt: ends ?? now + cooldownMs }
    return { ok: false, reason: 'duplicate', cooldownEndsAt: ends }
  }

  async ranking(nightId: string, limit: number): Promise<RankingEntry[]> {
    const rows = await this.memo(`ranking:${nightId}`, 3000, () =>
      this.rpc<SongRow[]>('ranking_noche', { p_night: nightId, p_limit: 100 }),
    )
    return rows.slice(0, limit).map(toEntry)
  }

  async activity(nightId: string, recent: number): Promise<NightActivity> {
    const r = await this.rpc<{ total: number; devices: number; recent: (Omit<SongRow, 'count'> & { created_at: string })[] }>(
      'actividad_noche', { p_night: nightId, p_recent: recent },
    )
    return {
      total: Number(r.total),
      devices: Number(r.devices),
      recent: r.recent.map((x) => ({
        key: x.song_key, id: x.track_id, title: x.title, artist: x.artist, cover: x.cover, duration: x.duration, at: Date.parse(x.created_at),
      })),
    }
  }

  async stats(desde: string, hasta: string, top: number): Promise<Stats> {
    const r = await this.rpc<{ total: number; nights: { night_id: string; total: number; devices: number }[]; top: SongRow[] }>(
      'estadisticas', { p_desde: desde, p_hasta: hasta, p_top: top },
    )
    return {
      total: Number(r.total),
      nights: r.nights.map((n) => ({ nightId: n.night_id, total: Number(n.total), devices: Number(n.devices) })),
      top: r.top.map((t) => ({ ...toEntry(t), nights: Number(t.nights) })),
    }
  }

  blacklistEntries(): Promise<BlacklistEntry[]> {
    return this.memo('blacklist', 30_000, async () => {
      const rows = await this.req<{ id: number; tipo: BlacklistEntry['tipo']; valor: string; etiqueta: string }[]>(
        '/lista_negra?select=id,tipo,valor,etiqueta&order=created_at.desc',
      )
      return rows.map((r) => ({ ...r, id: String(r.id) }))
    })
  }

  async addBlacklist(e: Omit<BlacklistEntry, 'id'>) {
    await this.req('/lista_negra?on_conflict=tipo,valor', {
      method: 'POST',
      headers: { prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(e),
    })
    this.cache.delete('blacklist')
  }

  async removeBlacklist(id: string) {
    if (!/^\d+$/.test(id)) return
    await this.req(`/lista_negra?id=eq.${id}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } })
    this.cache.delete('blacklist')
  }
}
