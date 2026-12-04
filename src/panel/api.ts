import type { BlacklistEntry, DjResponse, StatsResponse } from '../../shared/types'

export class Unauthorized extends Error {}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch('/api/panel/' + path, {
    credentials: 'same-origin',
    ...init,
    headers: init.body ? { 'content-type': 'application/json' } : undefined,
  })
  if (res.status === 401) throw new Unauthorized()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export const panelApi = {
  login: (password: string) => call<{ ok: true }>('login', { method: 'POST', body: JSON.stringify({ password }) }),
  logout: () => call('logout', { method: 'POST', body: '{}' }),
  noche: () => call<DjResponse>('noche'),
  listaNegra: () => call<{ entries: BlacklistEntry[] }>('lista-negra').then((r) => r.entries),
  vetarCancion: (trackId: string) => call('lista-negra', { method: 'POST', body: JSON.stringify({ tipo: 'cancion', trackId }) }),
  vetarArtista: (artista: string) => call('lista-negra', { method: 'POST', body: JSON.stringify({ tipo: 'artista', artista }) }),
  quitar: (id: string) => call(`lista-negra?id=${encodeURIComponent(id)}`, { method: 'DELETE', body: '{}' }),
  estadisticas: (dias: number) => call<StatsResponse>(`estadisticas?dias=${dias}`),
}
