import { describe, expect, it } from 'vitest'
import { getNightStatus } from './schedule'

// Diciembre: Madrid = UTC+1. Julio: Madrid = UTC+2.
// 3 dic 2026 es jueves.
const at = (iso: string) => new Date(iso)

describe('getNightStatus', () => {
  it('abre la madrugada del viernes (noche del jueves) hasta las 05:00', () => {
    expect(getNightStatus(at('2026-12-03T23:30:00Z'))).toEqual({
      open: true, nightId: '2026-12-03', closesAt: '05:00', nextEvening: null,
    })
  })

  it('cierra a las 05:00 del viernes y deja el ranking del jueves', () => {
    expect(getNightStatus(at('2026-12-04T04:00:00Z'))).toEqual({
      open: false, nightId: '2026-12-03', closesAt: null, nextEvening: '2026-12-04',
    })
  })

  it('sábado y domingo cierran a las 07:00', () => {
    expect(getNightStatus(at('2026-12-05T05:59:00Z'))).toMatchObject({ open: true, nightId: '2026-12-04', closesAt: '07:00' })
    expect(getNightStatus(at('2026-12-06T05:30:00Z'))).toMatchObject({ open: true, nightId: '2026-12-05', closesAt: '07:00' })
  })

  it('tras el domingo, la siguiente noche es el jueves', () => {
    expect(getNightStatus(at('2026-12-06T06:00:00Z'))).toEqual({
      open: false, nightId: '2026-12-05', closesAt: null, nextEvening: '2026-12-10',
    })
    expect(getNightStatus(at('2026-12-09T21:00:00Z'))).toMatchObject({ open: false, nightId: '2026-12-05', nextEvening: '2026-12-10' })
  })

  it('el jueves a las 23:59 aún no está abierto', () => {
    expect(getNightStatus(at('2026-12-10T22:59:00Z'))).toMatchObject({ open: false, nextEvening: '2026-12-10' })
    expect(getNightStatus(at('2026-12-10T23:00:00Z'))).toMatchObject({ open: true, nightId: '2026-12-10' })
  })

  it('respeta el horario de verano', () => {
    // sábado 4 jul 2026, 01:00 en Madrid
    expect(getNightStatus(at('2026-07-03T23:00:00Z'))).toMatchObject({ open: true, nightId: '2026-07-03' })
    // viernes 3 jul, 23:30 en Madrid: todavía cerrado
    expect(getNightStatus(at('2026-07-03T21:30:00Z'))).toMatchObject({ open: false })
  })

  it('forceOpen abre siempre (para pruebas)', () => {
    expect(getNightStatus(at('2026-12-09T12:00:00Z'), { forceOpen: true })).toMatchObject({ open: true, nightId: '2026-12-09' })
  })
})
