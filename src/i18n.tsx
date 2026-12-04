import { createContext, useContext, useState, type ReactNode } from 'react'
import { CLUB } from '../shared/config'

export type Lang = 'es' | 'en'

const es = {
  warningTitle: 'Antes de pedir',
  warningBody:
    'Las peticiones son sugerencias. Los DJs deciden qué suena y no están obligados a poner todas las canciones pedidas.',
  warningRule: `Puedes pedir una canción cada ${CLUB.cooldownMinutes} minutos.`,
  warningOk: 'Entendido',

  openUntil: (t: string) => `Peticiones abiertas hasta las ${t}`,
  openNow: 'Peticiones abiertas',
  closed: 'Peticiones cerradas',
  nextNight: (day: string) => `Volvemos la noche del ${day}`,

  searchLabel: 'Buscar canción',
  searchPlaceholder: 'Busca una canción o artista',
  clear: 'Borrar búsqueda',
  searching: 'Buscando…',
  noResults: 'No hemos encontrado nada. Prueba con otro nombre.',
  youRequested: 'Ya la pediste',

  confirmTitle: '¿Pedir esta canción?',
  confirmCta: 'Pedir canción',
  confirmNote: `Después tendrás que esperar ${CLUB.cooldownMinutes} minutos para pedir otra.`,
  cancel: 'Cancelar',
  sending: 'Enviando…',

  successTitle: '¡Petición enviada!',
  successBody: 'Tu petición ya cuenta en el ranking de esta noche.',
  followUs: 'Síguenos en Instagram',
  club: 'Discoteca',
  residentDjs: 'DJs residentes',
  seeRanking: 'Ver ranking',

  cooldownTitle: 'Podrás pedir otra canción en',
  cooldownHint: 'Mientras tanto, mira lo que está pidiendo la gente.',

  rankingTitle: 'Lo más pedido esta noche',
  rankingLast: 'Ranking de la última noche',
  rankingEmpty: 'Aún no hay peticiones. ¡Sé el primero!',
  requests: (n: number) => (n === 1 ? '1 petición' : `${n} peticiones`),
  plusOneLabel: (title: string) => `Pedir también ${title}`,
  yours: 'Tuya',

  errors: {
    cooldown: 'Aún no puedes pedir otra canción.',
    duplicate: 'Ya pediste esta canción esta noche.',
    blocked: 'Esta canción no está disponible para peticiones.',
    closed: 'Las peticiones están cerradas ahora mismo.',
    not_found: 'No encontramos esa canción en Deezer.',
    upstream: 'Deezer no responde ahora mismo. Inténtalo en un momento.',
    bad_request: 'Algo ha fallado. Inténtalo de nuevo.',
    network: 'Sin conexión. Comprueba tu internet e inténtalo de nuevo.',
  },

  poweredBy: 'Búsqueda de canciones con Deezer',
  privacy: 'Privacidad',
  back: 'Volver',
}

type Dict = typeof es

const en: Dict = {
  warningTitle: 'Before you request',
  warningBody:
    'Requests are suggestions. The DJs decide what plays and are not obliged to play every requested song.',
  warningRule: `You can request one song every ${CLUB.cooldownMinutes} minutes.`,
  warningOk: 'Got it',

  openUntil: (t: string) => `Requests open until ${t}`,
  openNow: 'Requests open',
  closed: 'Requests closed',
  nextNight: (day: string) => `Back on the night of ${day}`,

  searchLabel: 'Search song',
  searchPlaceholder: 'Search for a song or artist',
  clear: 'Clear search',
  searching: 'Searching…',
  noResults: "We couldn't find anything. Try another name.",
  youRequested: 'Requested',

  confirmTitle: 'Request this song?',
  confirmCta: 'Request song',
  confirmNote: `You'll have to wait ${CLUB.cooldownMinutes} minutes to request another one.`,
  cancel: 'Cancel',
  sending: 'Sending…',

  successTitle: 'Request sent!',
  successBody: "Your request now counts in tonight's ranking.",
  followUs: 'Follow us on Instagram',
  club: 'Club',
  residentDjs: 'Resident DJs',
  seeRanking: 'See ranking',

  cooldownTitle: 'You can request another song in',
  cooldownHint: 'Meanwhile, check out what people are requesting.',

  rankingTitle: 'Most requested tonight',
  rankingLast: "Last night's ranking",
  rankingEmpty: 'No requests yet. Be the first!',
  requests: (n: number) => (n === 1 ? '1 request' : `${n} requests`),
  plusOneLabel: (title: string) => `Request ${title} too`,
  yours: 'Yours',

  errors: {
    cooldown: "You can't request another song yet.",
    duplicate: 'You already requested this song tonight.',
    blocked: 'This song is not available for requests.',
    closed: 'Requests are closed right now.',
    not_found: "We couldn't find that song on Deezer.",
    upstream: "Deezer isn't responding right now. Try again in a moment.",
    bad_request: 'Something went wrong. Please try again.',
    network: 'No connection. Check your internet and try again.',
  },

  poweredBy: 'Song search powered by Deezer',
  privacy: 'Privacy',
  back: 'Back',
}

const dicts: Record<Lang, Dict> = { es, en }

function initialLang(): Lang {
  const saved = localStorage.getItem('g10_lang')
  if (saved === 'es' || saved === 'en') return saved
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en'
}

const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void } | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const setLang = (l: Lang) => {
    localStorage.setItem('g10_lang', l)
    document.documentElement.lang = l
    setLangState(l)
  }
  return <Ctx.Provider value={{ lang, t: dicts[lang], setLang }}>{children}</Ctx.Provider>
}

export function useT() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useT fuera de LangProvider')
  return v
}

/** "jueves 10 de diciembre" / "Thursday, December 10" */
export function formatEvening(iso: string, lang: Lang): string {
  const d = new Date(`${iso}T12:00:00Z`)
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  }).format(d)
}
