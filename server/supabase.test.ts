import { afterEach, describe, expect, it, vi } from 'vitest'
import { SupabaseStore } from './supabase'

const calls: { url: string; init: RequestInit }[] = []
function mockFetch(reply: unknown, status = 200) {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return new Response(JSON.stringify(reply), { status })
  })
}
afterEach(() => {
  calls.length = 0
  vi.unstubAllGlobals()
})

describe('SupabaseStore', () => {
  it('llama a pedir_cancion con la clave secreta y traduce la respuesta', async () => {
    mockFetch({ ok: false, reason: 'cooldown', cooldown_ends_at: '2026-12-04T00:10:00+00:00' })
    const s = new SupabaseStore('https://abc.supabase.co/', 'sb_secret_xyz')
    const r = await s.addRequest('2026-12-03', 'dev-1', { id: '7', title: 'Tusa (Explicit)', artist: 'KAROL G', cover: 'c', duration: 200 }, Date.parse('2026-12-04T00:05:00Z'), 600_000)
    expect(r).toEqual({ ok: false, reason: 'cooldown', cooldownEndsAt: Date.parse('2026-12-04T00:10:00Z') })
    expect(calls[0].url).toBe('https://abc.supabase.co/rest/v1/rpc/pedir_cancion')
    const h = calls[0].init.headers as Record<string, string>
    expect(h.apikey).toBe('sb_secret_xyz')
    expect(h.authorization).toBeUndefined()
    expect(JSON.parse(calls[0].init.body as string)).toMatchObject({ p_song_key: 'karol g|tusa', p_cooldown_seconds: 600, p_now: '2026-12-04T00:05:00.000Z' })
  })

  it('con clave antigua (JWT) añade Authorization', async () => {
    mockFetch([])
    await new SupabaseStore('https://abc.supabase.co', 'eyJhbGciOi.x.y').ranking('2026-12-03', 10)
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe('Bearer eyJhbGciOi.x.y')
  })

  it('convierte el ranking (count llega como texto si es bigint)', async () => {
    mockFetch([{ song_key: 'k', track_id: '1', title: 'T', artist: 'A', cover: '', duration: 1, count: '12' }])
    const r = await new SupabaseStore('https://abc.supabase.co', 'k').ranking('2026-12-03', 10)
    expect(r).toEqual([{ key: 'k', id: '1', title: 'T', artist: 'A', cover: '', duration: 1, count: 12 }])
  })

  it('un error de Supabase se convierte en excepción con el detalle', async () => {
    mockFetch({ message: 'permission denied' }, 401)
    await expect(new SupabaseStore('https://abc.supabase.co', 'k').blacklistEntries()).rejects.toThrow(/401.*permission denied/)
  })
})
