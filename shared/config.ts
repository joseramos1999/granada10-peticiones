/**
 * Configuración de la discoteca. Todo lo que cambia de un local a otro está aquí.
 * Los días se cuentan como en JavaScript: 0 = domingo, 1 = lunes … 6 = sábado.
 */
export const CLUB = {
  name: 'Granada10',
  timezone: 'Europe/Madrid',

  /** Minutos que tiene que esperar un móvil entre dos peticiones. */
  cooldownMinutes: 10,

  /**
   * Noches con peticiones abiertas. `evening` es el día en que empieza la noche;
   * las peticiones se abren a las 00:00 del día siguiente y se cierran a `closeHour`.
   */
  nights: [
    { evening: 4, closeHour: 5 }, // noche del jueves: viernes 00:00–05:00
    { evening: 5, closeHour: 7 }, // noche del viernes: sábado 00:00–07:00
    { evening: 6, closeHour: 7 }, // noche del sábado: domingo 00:00–07:00
  ],

  instagram: {
    club: 'granada10teatro',
    djs: ['juanjemartindj', 'joseramos_99'],
  },

  legal: {
    company: 'Discoteca Granada 10 Sociedad Limitada',
    cif: 'B05398441',
    address: 'C. Cárcel Baja, 10, 18010 Granada',
    email: 'info@discotecagranada10.es',
  },
} as const

export type NightRule = (typeof CLUB.nights)[number]
