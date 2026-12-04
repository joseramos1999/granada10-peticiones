import type { EstadoResponse, PeticionError, PeticionResponse, RankingResponse, Track } from '../shared/types'

export class ApiError extends Error {
  code: PeticionError | 'network'
  cooldownEndsAt: number | null
  constructor(code: PeticionError | 'network', cooldownEndsAt: number | null = null) {
    super(code)
    this.code = code
    this.cooldownEndsAt = cooldownEndsAt
  }
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { credentials: 'same-origin', signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError('network')
  }
  if (!res.ok) throw new ApiError(res.status === 502 ? 'upstream' : 'bad_request')
  return res.json() as Promise<T>
}

export const api = {
  estado: () => getJson<EstadoResponse>('/api/estado'),
  ranking: () => getJson<RankingResponse>('/api/ranking'),
  buscar: (q: string, signal?: AbortSignal) =>
    getJson<{ tracks: Track[] }>(`/api/buscar?q=${encodeURIComponent(q)}`, signal).then((r) => r.tracks),

  async pedir(trackId: string): Promise<PeticionResponse> {
    let res: Response
    try {
      res = await fetch('/api/peticion', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ trackId }),
      })
    } catch {
      throw new ApiError('network')
    }
    const body = (await res.json().catch(() => ({}))) as PeticionResponse
    if (!res.ok || !body.ok) throw new ApiError(body.error ?? 'bad_request', body.cooldownEndsAt ?? null)
    return body
  },
}
