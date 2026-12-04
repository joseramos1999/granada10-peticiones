# Peticiones · Granada10

Web móvil para que los clientes de Granada10 pidan canciones a los DJs (acceso por QR).

## Cómo funciona
- Aviso inicial: las peticiones son sugerencias.
- Búsqueda en Deezer → confirmar → pop-up "¡Petición enviada!" con el Instagram del club y los DJs → ranking.
- Una petición cada 10 minutos por móvil; la misma canción solo una vez por noche.
- Las versiones de una misma canción en Deezer (single, álbum, remaster…) cuentan juntas en el ranking.
- Solo se aceptan peticiones en horario: madrugadas de viernes 00–05, sábado y domingo 00–07 (hora de Madrid).
- Español / inglés automático según el idioma del móvil.

## Desarrollo
```bash
npm install
npm test                                     # pruebas
G10_FORCE_OPEN=1 G10_SEED=1 npm run dev      # web abierta y con ranking de ejemplo
G10_NOW=2026-12-09T20:00:00Z npm run dev     # simular otra hora (p. ej. cerrado)
```
Detrás de un proxy, añade `NODE_USE_ENV_PROXY=1` para que el servidor llegue a Deezer.

## Dónde se cambia cada cosa
- `shared/config.ts` — horario, minutos de espera, Instagram, datos legales.
- `src/index.css` — color de acento (`--color-accent`).
- `src/i18n.tsx` — todos los textos (ES/EN).
- `server/` — lógica del servidor (horario, Deezer, reglas de petición).

## Pendiente (fase 2)
- Base de datos Supabase y despliegue en Cloudflare Pages.
- Vista DJ de solo lectura y página de ajustes (lista negra, estadísticas).
- Borrado automático del identificador de móvil a los 30 días.
