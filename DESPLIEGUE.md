# Cómo publicar la web (Supabase + Cloudflare)

Solo hay que hacerlo una vez. Después, cada cambio que se suba a GitHub se publica solo.

## 1. Base de datos (Supabase)

1. Entra en tu proyecto de Supabase → **SQL Editor** → **New query**.
2. Copia **todo** el contenido de [`supabase/schema.sql`](supabase/schema.sql), pégalo y pulsa **Run**.
   Debe terminar sin errores ("Success"). Se puede volver a ejecutar sin perder datos.
3. Ve a **Project Settings → API Keys** (o **Data API**) y localiza:
   - **Project URL** (algo como `https://abcd1234.supabase.co`).
   - Una **secret key** (`sb_secret_…`). Si tu proyecto solo muestra las claves antiguas, usa la **service_role**.

   ⚠️ La clave secreta da acceso total a la base de datos: no la compartas ni la pegues en ningún chat.

## 2. Alojamiento (Cloudflare Workers)

1. En Cloudflare: **Workers & Pages → Create → Import a repository** y elige
   `joseramos1999/granada10-peticiones` (autoriza GitHub si lo pide).
2. Configuración de compilación:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - Directorio raíz: el de por defecto (`/`).
3. Pulsa **Deploy**. La web se verá, pero las peticiones darán error hasta el paso 4.
4. En el Worker creado → **Settings → Variables and Secrets** añade:

   | Nombre | Tipo | Valor |
   |---|---|---|
   | `SUPABASE_URL` | Text | la Project URL del paso 1.3 |
   | `SUPABASE_SECRET_KEY` | Secret | la secret key del paso 1.3 |
   | `PANEL_PASSWORD` | Secret | contraseña del panel de DJs (larga, p. ej. 4 palabras) |

   Guarda. Los cambios se aplican en unos segundos.

## 3. Comprobar

- `https://granada10-peticiones.<tu-subdominio>.workers.dev` → la web de peticiones.
- `…/dj` → vista de cabina (pide la contraseña del panel).
- `…/ajustes` → lista negra y estadísticas.

Fuera de horario la web muestra "Peticiones cerradas": es normal.

## Cambiar cosas más adelante

- **Contraseña del panel:** cambia `PANEL_PASSWORD` en Cloudflare. Se cierran todas las sesiones.
- **Horario, Instagram, minutos de espera:** `shared/config.ts` (y subir a GitHub).
- **Color:** `--color-accent` en `src/index.css`.
