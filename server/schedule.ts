import { CLUB } from '../shared/config'
import type { NightStatus } from '../shared/types'

interface LocalParts { y: number; m: number; d: number; h: number; min: number }

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: CLUB.timezone,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

function localParts(date: Date): LocalParts {
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute }
}

const DAY = 86_400_000
const HOUR = 3_600_000

/** Medianoche (hora local) del día dado, expresada como si la hora local fuera UTC. */
function localMidnight(p: LocalParts, offsetDays = 0): number {
  return Date.UTC(p.y, p.m - 1, p.d) + offsetDays * DAY
}

const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10)
const weekday = (t: number) => new Date(t).getUTCDay()

/**
 * Calcula si las peticiones están abiertas ahora mismo en Madrid.
 * Trabaja en "hora local como si fuera UTC" para que los cambios de hora no afecten.
 */
export function getNightStatus(now: Date, opts: { forceOpen?: boolean } = {}): NightStatus {
  const p = localParts(now)
  const nowLocal = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min)
  const today = localMidnight(p)

  if (opts.forceOpen) {
    const evening = p.h < 12 ? today - DAY : today
    return { open: true, nightId: isoDay(evening), closesAt: null, nextEvening: null }
  }

  const ruleFor = (eveningMidnight: number) => CLUB.nights.find((n) => n.evening === weekday(eveningMidnight))

  // ¿Estamos dentro de una noche? Solo puede ser la que empezó ayer por la tarde.
  const yesterday = today - DAY
  const current = ruleFor(yesterday)
  if (current && nowLocal < today + current.closeHour * HOUR) {
    return {
      open: true,
      nightId: isoDay(yesterday),
      closesAt: `${String(current.closeHour).padStart(2, '0')}:00`,
      nextEvening: null,
    }
  }

  // Cerrado: última noche que ya terminó y próxima que empieza.
  let last: string | null = null
  for (let k = 1; k <= 8 && !last; k++) {
    if (ruleFor(today - k * DAY)) last = isoDay(today - k * DAY)
  }
  let next: string | null = null
  for (let k = 0; k <= 7 && !next; k++) {
    if (ruleFor(today + k * DAY)) next = isoDay(today + k * DAY)
  }
  return { open: false, nightId: last, closesAt: null, nextEvening: next }
}
