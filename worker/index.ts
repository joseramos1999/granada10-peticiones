/**
 * Servidor en Cloudflare Workers: atiende /api/* y deja el resto (la web) a los
 * archivos estáticos de dist/, que Cloudflare sirve sin pasar por aquí.
 */
import { setDeezerBase } from '../server/deezer'
import { handleApi } from '../server/handlers'
import { SupabaseStore } from '../server/supabase'

interface Env {
  ASSETS: Fetcher
  SUPABASE_URL?: string
  SUPABASE_SECRET_KEY?: string
  PANEL_PASSWORD?: string
  /** Solo pruebas locales (.dev.vars). */
  DEEZER_API_BASE?: string
}

let store: SupabaseStore | null = null

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)

    if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
      return Response.json({ error: 'not_configured', detail: 'Faltan SUPABASE_URL o SUPABASE_SECRET_KEY' }, { status: 503 })
    }
    if (env.DEEZER_API_BASE) setDeezerBase(env.DEEZER_API_BASE)
    store ??= new SupabaseStore(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY)
    const res = await handleApi(request, { store, panelPassword: env.PANEL_PASSWORD })
    return res ?? new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>
