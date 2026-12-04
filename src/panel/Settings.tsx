import { useCallback, useEffect, useState } from 'react'
import type { BlacklistEntry, StatsResponse, Track } from '../../shared/types'
import { api } from '../api'
import { Cover, formatDuration, Slash } from '../components/ui'
import { panelApi, Unauthorized } from './api'
import { formatNight, PanelShell } from './Shell'

type Tab = 'lista' | 'stats'

export default function Settings() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.search).get('tab') === 'stats' ? 'stats' : 'lista'))

  const guard = useCallback(async <T,>(p: Promise<T>): Promise<T | null> => {
    try {
      const v = await p
      setLoggedIn(true)
      return v
    } catch (e) {
      if (e instanceof Unauthorized) setLoggedIn(false)
      else alert('No se ha podido conectar. Inténtalo de nuevo.')
      return null
    }
  }, [])

  const choose = (t: Tab) => {
    setTab(t)
    history.replaceState(null, '', t === 'stats' ? '/ajustes?tab=stats' : '/ajustes')
  }

  return (
    <PanelShell active="ajustes" loggedIn={loggedIn} onLogin={() => setLoggedIn(true)}>
      <div className="mb-6 flex gap-2" role="tablist">
        {(['lista', 'stats'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => choose(t)}
            className={`min-h-11 rounded-full border px-4 text-sm font-bold ${
              tab === t ? 'border-accent bg-accent text-black' : 'border-line text-muted'
            }`}
          >
            {t === 'lista' ? 'Lista negra' : 'Estadísticas'}
          </button>
        ))}
      </div>
      {loggedIn !== false && (tab === 'lista' ? <Blacklist guard={guard} /> : <Stats guard={guard} />)}
    </PanelShell>
  )
}

type Guard = <T>(p: Promise<T>) => Promise<T | null>

function Blacklist({ guard }: { guard: Guard }) {
  const [entries, setEntries] = useState<BlacklistEntry[] | null>(null)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Track[]>([])
  const [artist, setArtist] = useState('')

  const reload = useCallback(async () => {
    const e = await guard(panelApi.listaNegra())
    if (e) setEntries(e)
  }, [guard])

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    if (q.trim().length < 2) return
    const ctrl = new AbortController()
    const id = setTimeout(() => api.buscar(q.trim(), ctrl.signal).then(setResults, () => {}), 350)
    return () => {
      clearTimeout(id)
      ctrl.abort()
    }
  }, [q])

  async function blockSong(t: Track) {
    await guard(panelApi.vetarCancion(t.id))
    setResults((r) => r.filter((x) => x.id !== t.id))
    reload()
  }

  async function blockArtist(e: React.FormEvent) {
    e.preventDefault()
    if (artist.trim().length < 2) return
    await guard(panelApi.vetarArtista(artist.trim()))
    setArtist('')
    reload()
  }

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted">
        Lo que está aquí no aparece en la búsqueda ni en el ranking, y no se puede pedir. Al vetar una canción se
        bloquean todas sus versiones (single, álbum, remaster…); los remixes hay que vetarlos aparte.
      </p>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">
          <Slash />
          Vetar una canción
        </h2>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busca la canción en Deezer"
          className="h-12 w-full rounded-xl border border-line bg-panel px-4 focus:border-accent focus:outline-none"
        />
        {q.trim().length >= 2 && (
          <ul className="mt-2 flex flex-col gap-1">
            {results.slice(0, 8).map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
                <Cover src={t.cover} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{t.title}</p>
                  <p className="truncate text-sm text-muted">
                    {t.artist} · {formatDuration(t.duration)}
                  </p>
                </div>
                <button
                  onClick={() => blockSong(t)}
                  className="min-h-10 shrink-0 rounded-lg border border-red-500/60 px-3 text-sm font-bold text-red-400"
                >
                  Vetar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">
          <Slash />
          Vetar un artista
        </h2>
        <form onSubmit={blockArtist} className="flex gap-2">
          <input
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Nombre del artista"
            className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-panel px-4 focus:border-accent focus:outline-none"
          />
          <button disabled={artist.trim().length < 2} className="rounded-xl bg-white px-4 font-bold text-black disabled:opacity-40">
            Vetar
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">
          <Slash />
          Vetados {entries && <span className="text-muted">({entries.length})</span>}
        </h2>
        {!entries ? (
          <div className="h-16 animate-pulse rounded-xl bg-panel" />
        ) : entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line py-6 text-center text-muted">Nada vetado todavía</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2">
                <span className="w-16 shrink-0 text-xs font-bold text-muted uppercase">{e.tipo === 'cancion' ? 'Canción' : 'Artista'}</span>
                <span className="min-w-0 flex-1 truncate">{e.etiqueta}</span>
                <button
                  onClick={async () => {
                    await guard(panelApi.quitar(e.id))
                    reload()
                  }}
                  className="min-h-10 shrink-0 px-2 text-sm font-semibold text-muted underline"
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

const PERIODS = [
  { dias: 30, label: '30 días' },
  { dias: 90, label: '3 meses' },
  { dias: 365, label: '1 año' },
  { dias: 0, label: 'Todo' },
]

function Stats({ guard }: { guard: Guard }) {
  const [dias, setDias] = useState(30)
  const [data, setData] = useState<StatsResponse | null>(null)

  useEffect(() => {
    let live = true
    guard(panelApi.estadisticas(dias)).then((d) => live && d && setData(d))
    return () => {
      live = false
    }
  }, [dias, guard])

  const max = Math.max(1, ...(data?.nights.map((n) => n.total) ?? []))
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.dias}
            onClick={() => setDias(p.dias)}
            className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${dias === p.dias ? 'bg-white text-black' : 'text-muted'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="h-40 animate-pulse rounded-xl bg-panel" />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Card n={data.total} label="peticiones" />
            <Card n={data.nights.length} label="noches" />
            <Card n={data.nights.length ? Math.round(data.total / data.nights.length) : 0} label="media por noche" />
          </div>

          <section>
            <h2 className="mb-3 text-lg font-extrabold">
              <Slash />
              Canciones más pedidas
            </h2>
            {data.top.length === 0 ? (
              <p className="text-muted">Sin datos en este periodo.</p>
            ) : (
              <ol className="flex flex-col gap-1">
                {data.top.map((t, i) => (
                  <li key={t.key} className="flex items-center gap-3 py-1">
                    <span className="w-6 text-right font-black text-muted tabular-nums">{i + 1}</span>
                    <Cover src={t.cover} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{t.title}</p>
                      <p className="truncate text-sm text-muted">{t.artist}</p>
                    </div>
                    <span className="shrink-0 text-right text-sm">
                      <b className="tabular-nums">{t.count}</b> <span className="text-muted">pet.</span>
                      <span className="block text-xs text-muted">
                        {t.nights} {t.nights === 1 ? 'noche' : 'noches'}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-extrabold">
              <Slash />
              Peticiones por noche
            </h2>
            <ul className="flex flex-col gap-1.5">
              {data.nights.map((n) => (
                <li key={n.nightId} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-muted capitalize">{formatNight(n.nightId)}</span>
                  <span className="h-5 flex-1">
                    <span className="block h-full rounded bg-accent" style={{ width: `${(n.total / max) * 100}%` }} />
                  </span>
                  <span className="w-28 shrink-0 text-right tabular-nums">
                    <b>{n.total}</b> <span className="text-muted">· {n.devices} móviles</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

function Card({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl border border-line px-4 py-3">
      <p className="text-3xl font-black tabular-nums">{n}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}
