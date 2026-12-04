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

## Panel de DJs
- `/dj` — vista de cabina de solo lectura: ranking, últimas peticiones, total de peticiones y móviles. Se actualiza cada 10 s y puede mantener la pantalla encendida.
- `/ajustes` — lista negra (canciones y artistas) y estadísticas (30 días, 3 meses, 1 año, todo).
- Contraseña en la variable `PANEL_PASSWORD` (en desarrollo: `granada10`).

## Arquitectura
- Web: Vite + React (`src/`), archivos estáticos servidos por Cloudflare.
- Servidor: Cloudflare Worker (`worker/index.ts`) → `server/handlers.ts`.
- Base de datos: Supabase/Postgres (`supabase/schema.sql`), accedida solo desde el servidor con la clave secreta.

Publicación: ver [DESPLIEGUE.md](DESPLIEGUE.md).

## Probar el Worker en local
```bash
# .dev.vars (no se sube a GitHub):
# SUPABASE_URL=...  SUPABASE_SECRET_KEY=...  PANEL_PASSWORD=...
npm run preview:worker
```
