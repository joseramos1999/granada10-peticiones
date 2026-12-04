import { useCallback, useEffect, useRef, useState } from 'react'
import { songKey } from '../shared/song'
import type { EstadoResponse, RankingEntry, Track } from '../shared/types'
import { api, ApiError } from './api'
import { ConfirmSheet, SuccessModal, WarningModal } from './components/Dialogs'
import { Ranking } from './components/Ranking'
import { Cover, formatDuration, Logo } from './components/ui'
import { formatEvening, useT } from './i18n'

const WARNING_KEY = 'g10_aviso'
const WARNING_EVERY = 12 * 3600_000
const RANKING_EVERY = 15_000

function needsWarning() {
  const at = Number(localStorage.getItem(WARNING_KEY) ?? 0)
  return Date.now() - at > WARNING_EVERY
}

export default function Home() {
  const { t, lang, setLang } = useT()
  const [estado, setEstado] = useState<EstadoResponse | null>(null)
  const [offset, setOffset] = useState(0) // reloj del servidor - reloj del móvil
  const [ranking, setRanking] = useState<RankingEntry[]>([])
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ q: string; tracks: Track[] } | null>(null)
  const [confirm, setConfirm] = useState<Track | null>(null)
  const [sending, setSending] = useState(false)
  const [success, setSuccess] = useState<Track | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<string | null>(null)
  const [showWarning, setShowWarning] = useState(needsWarning)
  const [now, setNow] = useState(() => Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  const loadEstado = useCallback(async () => {
    try {
      const e = await api.estado()
      setOffset(e.serverNow - Date.now())
      setEstado(e)
    } catch {
      setError(t.errors.network)
    }
  }, [t])

  const loadRanking = useCallback(async () => {
    try {
      setRanking((await api.ranking()).entries)
    } catch {
      /* se reintenta en el siguiente ciclo */
    }
  }, [])

  // Carga inicial, refresco periódico del ranking y al volver a la pestaña.
  useEffect(() => {
    loadEstado()
    loadRanking()
    const id = setInterval(() => document.visibilityState === 'visible' && loadRanking(), RANKING_EVERY)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadEstado()
        loadRanking()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [loadEstado, loadRanking])

  // Cuenta atrás.
  const cooldownLeft = estado?.cooldownEndsAt ? Math.max(0, estado.cooldownEndsAt - (now + offset)) : 0
  const inCooldown = cooldownLeft > 0
  useEffect(() => {
    if (!inCooldown) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [inCooldown])

  // Búsqueda con espera de 350 ms mientras se escribe.
  const q = query.trim()
  const showingResults = q.length >= 2
  const results = found?.tracks ?? null // mientras escribe, se ven atenuados los anteriores
  const searching = showingResults && found?.q !== q
  useEffect(() => {
    if (q.length < 2) return
    const ctrl = new AbortController()
    const id = setTimeout(async () => {
      try {
        setFound({ q, tracks: await api.buscar(q, ctrl.signal) })
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        setFound({ q, tracks: [] })
        setError(e instanceof ApiError ? t.errors[e.code] : t.errors.network)
      }
    }, 350)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [q, t])

  useEffect(() => {
    if (!error) return
    const id = setTimeout(() => setError(null), 4500)
    return () => clearTimeout(id)
  }, [error])

  async function pedir(track: Track) {
    setSending(true)
    try {
      const r = await api.pedir(track.id)
      setNow(Date.now())
      setEstado((e) => e && { ...e, cooldownEndsAt: r.cooldownEndsAt ?? null, requested: [...e.requested, songKey(r.track ?? track)] })
      setConfirm(null)
      setSuccess(r.track ?? track)
      setQuery('')
      inputRef.current?.blur()
      loadRanking()
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('network')
      setConfirm(null)
      setError(t.errors[err.code])
      if (err.code === 'cooldown' || err.code === 'closed' || err.code === 'duplicate') loadEstado()
    } finally {
      setSending(false)
    }
  }

  function closeSuccess() {
    const key = success ? songKey(success) : null
    setSuccess(null)
    setHighlight(key)
    // Lleva al usuario a su canción dentro del ranking (o al ranking si aún no ha llegado).
    requestAnimationFrame(() => {
      const row = key && document.querySelector(`[data-song="${CSS.escape(key)}"]`)
      if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' })
      else document.getElementById('ranking')?.scrollIntoView({ behavior: 'smooth' })
    })
    setTimeout(() => setHighlight(null), 5200)
  }

  const open = !!estado?.open
  const canRequest = open && !inCooldown
  const requested = estado?.requested ?? []
  const counts = new Map(ranking.map((e) => [e.key, e.count]))

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="relative flex flex-col items-center pt-4 pb-5">
        <button
          onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
          className="absolute top-3 right-0 min-h-11 min-w-11 rounded-full text-xs font-bold tracking-wider text-muted"
          aria-label={lang === 'es' ? 'Switch to English' : 'Cambiar a español'}
        >
          {lang === 'es' ? 'EN' : 'ES'}
        </button>
        <Logo className="w-28" />
        <StatusPill estado={estado} />
      </header>

      <main className="flex flex-1 flex-col gap-6 pb-8">
        {!estado ? (
          <div className="h-14 animate-pulse rounded-xl bg-panel" />
        ) : !open ? (
          <div className="rounded-xl border border-line px-5 py-6 text-center">
            <p className="text-lg font-bold">{t.closed}</p>
            {estado.nextEvening && (
              <p className="mt-1 text-muted">{t.nextNight(formatEvening(estado.nextEvening, lang))}</p>
            )}
          </div>
        ) : inCooldown ? (
          <div className="rounded-xl border border-line bg-panel px-5 py-5 text-center">
            <p className="text-sm text-muted">{t.cooldownTitle}</p>
            <p className="my-1 text-5xl font-black text-accent tabular-nums" aria-live="polite">
              {formatDuration(Math.ceil(cooldownLeft / 1000))}
            </p>
            <p className="text-sm text-muted">{t.cooldownHint}</p>
          </div>
        ) : (
          <div className="sticky top-0 z-20 -mx-4 bg-ink/95 px-4 py-2 backdrop-blur">
            <label htmlFor="q" className="sr-only">
              {t.searchLabel}
            </label>
            <div className="relative">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                id="q"
                ref={inputRef}
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="h-14 w-full rounded-xl border border-line bg-panel pr-12 pl-12 text-base text-white placeholder:text-muted focus:border-accent focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => {
                    setQuery('')
                    inputRef.current?.focus()
                  }}
                  aria-label={t.clear}
                  className="absolute top-1/2 right-1 flex size-12 -translate-y-1/2 items-center justify-center text-xl text-muted"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        )}

        {showingResults && canRequest ? (
          <section aria-label={t.searchLabel} aria-busy={searching}>
            {searching && !results ? (
              <p className="py-6 text-center text-muted">{t.searching}</p>
            ) : !searching && results?.length === 0 ? (
              <p className="py-6 text-center text-muted">{t.noResults}</p>
            ) : (
              <ul className={`flex flex-col gap-1 transition-opacity ${searching ? 'opacity-60' : ''}`}>
                {results?.map((tr) => {
                  const key = songKey(tr)
                  const done = requested.includes(key)
                  const n = counts.get(key)
                  return (
                    <li key={tr.id}>
                      <button
                        disabled={done}
                        onClick={() => setConfirm(tr)}
                        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition active:bg-panel disabled:opacity-60"
                      >
                        <Cover src={tr.cover} size={48} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold">{tr.title}</p>
                          <p className="flex gap-1 text-sm text-muted">
                            <span className="truncate">{tr.artist}</span>
                            <span className="shrink-0">· {formatDuration(tr.duration)}</span>
                            {n ? <span className="shrink-0 text-accent">· {t.requests(n)}</span> : null}
                          </p>
                        </div>
                        {done ? (
                          <span className="shrink-0 text-xs font-bold text-muted">{t.youRequested}</span>
                        ) : (
                          <span aria-hidden className="shrink-0 text-2xl font-light text-accent">
                            +
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ) : (
          estado && (
            <Ranking
              entries={ranking}
              title={open ? t.rankingTitle : t.rankingLast}
              requested={requested}
              canRequest={canRequest}
              highlightId={highlight}
              onPlusOne={setConfirm}
            />
          )
        )}
      </main>

      <footer className="flex flex-col items-center gap-2 border-t border-line py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-xs text-muted">
        <p>{t.poweredBy}</p>
        <a href="/privacidad" className="underline underline-offset-2">
          {t.privacy}
        </a>
      </footer>

      {error && (
        <div
          role="alert"
          className="anim-rise fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-black shadow-2xl"
          onClick={() => setError(null)}
        >
          {error}
        </div>
      )}

      {confirm && (
        <ConfirmSheet track={confirm} sending={sending} onConfirm={() => pedir(confirm)} onCancel={() => setConfirm(null)} />
      )}
      {success && <SuccessModal track={success} onClose={closeSuccess} />}
      {showWarning && (
        <WarningModal
          onAccept={() => {
            localStorage.setItem(WARNING_KEY, String(Date.now()))
            setShowWarning(false)
          }}
        />
      )}
    </div>
  )
}

function StatusPill({ estado }: { estado: EstadoResponse | null }) {
  const { t } = useT()
  if (!estado) return <div className="mt-4 h-7" />
  return (
    <p className="mt-4 flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold">
      <span className={`size-2 rounded-full ${estado.open ? 'anim-pulse bg-accent' : 'bg-muted'}`} aria-hidden />
      {estado.open ? (estado.closesAt ? t.openUntil(estado.closesAt) : t.openNow) : t.closed}
    </p>
  )
}
