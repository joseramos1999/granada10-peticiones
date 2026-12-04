import { useState, type ReactNode } from 'react'
import { Logo } from '../components/ui'
import { panelApi } from './api'

/** Estructura común del panel: cabecera, navegación y acceso con contraseña. */
export function PanelShell({
  active,
  loggedIn,
  onLogin,
  children,
  wide = false,
}: {
  active: 'dj' | 'ajustes'
  loggedIn: boolean | null
  onLogin: () => void
  children: ReactNode
  wide?: boolean
}) {
  if (loggedIn === false) return <Login onDone={onLogin} />
  const link = (href: string, label: string, on: boolean) => (
    <a
      href={href}
      className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-bold ${on ? 'bg-white text-black' : 'text-muted'}`}
    >
      {label}
    </a>
  )
  return (
    <div className={`mx-auto min-h-dvh px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
      <header className="mb-5 flex items-center gap-3 border-b border-line pb-3">
        <Logo className="w-14" />
        <nav className="flex flex-1 gap-1">
          {link('/dj', 'Vista DJ', active === 'dj')}
          {link('/ajustes', 'Ajustes', active === 'ajustes')}
        </nav>
        <button
          onClick={async () => {
            await panelApi.logout().catch(() => {})
            window.location.reload()
          }}
          className="min-h-11 px-2 text-sm text-muted"
        >
          Salir
        </button>
      </header>
      {/* Mientras no se sabe si hay sesión se muestra el contenido: es él quien la comprueba. */}
      {children}
    </div>
  )
}

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await panelApi.login(password)
      onDone()
    } catch {
      setError('Contraseña incorrecta')
      setPassword('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <Logo className="mx-auto mb-8 w-28" />
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h1 className="mb-1 text-center text-xl font-extrabold">Panel de DJs</h1>
        <label htmlFor="pw" className="sr-only">
          Contraseña
        </label>
        <input
          id="pw"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          className="h-14 rounded-xl border border-line bg-panel px-4 text-base focus:border-accent focus:outline-none"
        />
        {error && (
          <p role="alert" className="text-center text-sm font-semibold text-red-400">
            {error}
          </p>
        )}
        <button
          disabled={busy || !password}
          className="min-h-13 rounded-xl bg-accent font-bold text-black disabled:opacity-50"
        >
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}

/** "hace 3 min" */
export function ago(t: number, now: number): string {
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return 'ahora'
  const m = Math.round(s / 60)
  if (m < 60) return `hace ${m} min`
  return m % 60 ? `hace ${Math.floor(m / 60)} h ${m % 60} min` : `hace ${m / 60} h`
}

export const formatNight = (iso: string) =>
  new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T12:00:00Z`),
  )
