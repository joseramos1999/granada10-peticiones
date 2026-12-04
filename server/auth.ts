/**
 * Sesión del panel de DJs: cookie firmada con HMAC usando la contraseña del panel.
 * Cambiar la contraseña cierra todas las sesiones abiertas.
 */
const COOKIE = 'g10panel'
const DAYS = 30
const enc = new TextEncoder()

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Comparación en tiempo constante. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function checkPassword(given: string, password: string): Promise<boolean> {
  // Se comparan los HMAC para no filtrar la longitud de la contraseña.
  return same(await hmac('g10-login', given), await hmac('g10-login', password))
}

export async function sessionCookie(password: string, now: number, secure: boolean): Promise<string> {
  const exp = String(now + DAYS * 86_400_000)
  const value = `${exp}.${await hmac(password, `panel:${exp}`)}`
  return `${COOKIE}=${value}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`
}

export const clearCookie = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`

export async function isLoggedIn(req: Request, password: string, now: number): Promise<boolean> {
  const m = (req.headers.get('cookie') ?? '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([\\w-]+)`))
  if (!m || Number(m[1]) < now) return false
  return same(m[2], await hmac(password, `panel:${m[1]}`))
}
