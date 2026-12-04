export interface Track {
  id: string
  title: string
  artist: string
  cover: string
  duration: number // segundos
}

export interface RankingEntry extends Track {
  /** Clave de canción (ver shared/song.ts); varias versiones de Deezer cuentan juntas. */
  key: string
  count: number
}

export interface NightStatus {
  open: boolean
  /** Noche en curso si está abierto; si no, la última noche que hubo (para el ranking congelado). */
  nightId: string | null
  /** Hora de cierre "HH:00" si está abierto. */
  closesAt: string | null
  /** Próxima noche: fecha (YYYY-MM-DD) del día en que empieza. */
  nextEvening: string | null
}

export interface DeviceState {
  cooldownEndsAt: number | null // epoch ms
  requested: string[] // claves (songKey) de canciones ya pedidas esta noche
}

export interface EstadoResponse extends NightStatus, DeviceState {
  serverNow: number
  cooldownMinutes: number
}

export interface RankingResponse {
  nightId: string | null
  entries: RankingEntry[]
}

export type PeticionError = 'closed' | 'cooldown' | 'duplicate' | 'blocked' | 'not_found' | 'bad_request' | 'upstream'

export interface PeticionResponse {
  ok: boolean
  error?: PeticionError
  track?: Track
  cooldownEndsAt?: number | null
}

// ---- Panel de DJs -------------------------------------------------------

export interface BlacklistEntry {
  id: string
  tipo: 'cancion' | 'artista'
  valor: string // song_key o artista en minúsculas
  etiqueta: string
}

export interface RecentRequest extends Track {
  key: string
  at: number
}

export interface NightActivity {
  total: number
  devices: number
  recent: RecentRequest[]
}

export interface DjResponse extends NightStatus, NightActivity {
  serverNow: number
  ranking: RankingEntry[]
}

export interface StatsResponse {
  desde: string
  hasta: string
  total: number
  nights: { nightId: string; total: number; devices: number }[]
  top: (RankingEntry & { nights: number })[]
}
