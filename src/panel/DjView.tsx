import { useCallback, useEffect, useState } from 'react'
import type { DjResponse } from '../../shared/types'
import { Cover, Slash } from '../components/ui'
import { panelApi, Unauthorized } from './api'
import { ago, formatNight, PanelShell } from './Shell'

const REFRESH = 10_000

/** Vista de cabina: solo lectura, letra grande, se actualiza sola. */
export default function DjView() {
  const [data, setData] = useState<DjResponse | null>(null)
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  const [stale, setStale] = useState(false)
  const [awake, setAwake] = useState<WakeLockSentinel | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await panelApi.noche())
      setLoggedIn(true)
      setStale(false)
    } catch (e) {
      if (e instanceof Unauthorized) setLoggedIn(false)
      else setStale(true)
    }
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, REFRESH)
    return () => clearInterval(id)
  }, [load])

  // La pantalla se apaga sola en tablets y móviles; el bloqueo se pierde al cambiar de app.
  useEffect(() => {
    if (!awake) return
    const relock = async () => {
      if (document.visibilityState === 'visible' && awake.released) {
        setAwake(await navigator.wakeLock.request('screen').catch(() => null))
      }
    }
    document.addEventListener('visibilitychange', relock)
    return () => document.removeEventListener('visibilitychange', relock)
  }, [awake])

  async function toggleAwake() {
    if (awake && !awake.released) {
      await awake.release()
      setAwake(null)
    } else {
      setAwake(await navigator.wakeLock?.request('screen').catch(() => null))
    }
  }

  const now = data?.serverNow ?? 0
  return (
    <PanelShell active="dj" loggedIn={loggedIn} onLogin={load} wide>
      {!data && <div className="h-64 animate-pulse rounded-xl bg-panel" />}
      {data && (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="flex items-center gap-2 text-lg font-bold">
              <span className={`size-3 rounded-full ${data.open ? 'anim-pulse bg-accent' : 'bg-muted'}`} />
              {data.open ? `Abierto${data.closesAt ? ` hasta las ${data.closesAt}` : ''}` : 'Cerrado'}
              {data.nightId && <span className="font-normal text-muted">· noche del {formatNight(data.nightId)}</span>}
            </p>
            <Stat n={data.total} label="peticiones" />
            <Stat n={data.devices} label="móviles" />
            <div className="ml-auto flex items-center gap-3">
              {stale && <span className="text-sm font-semibold text-red-400">Sin conexión, reintentando…</span>}
              {'wakeLock' in navigator && (
                <button
                  onClick={toggleAwake}
                  className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${
                    awake && !awake.released ? 'border-accent text-accent' : 'border-line text-muted'
                  }`}
                >
                  {awake && !awake.released ? '☀ Pantalla siempre encendida' : 'Mantener pantalla encendida'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[2fr_1fr]">
            <section className="min-w-0">
              <h2 className="mb-3 text-xl font-extrabold">
                <Slash />
                {data.open ? 'Ranking de esta noche' : 'Ranking de la última noche'}
              </h2>
              {data.ranking.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line py-12 text-center text-lg text-muted">
                  Todavía no hay peticiones
                </p>
              ) : (
                <ol className="flex flex-col gap-1.5">
                  {data.ranking.map((e, i) => (
                    <li key={e.key} className={`flex items-center gap-3 rounded-xl px-2 py-2 sm:gap-4 sm:px-3 ${i < 3 ? 'bg-panel' : ''}`}>
                      <span className={`w-7 shrink-0 text-center text-xl sm:w-9 sm:text-2xl font-black tabular-nums ${i < 3 ? 'text-accent' : 'text-muted'}`}>
                        {i + 1}
                      </span>
                      <Cover src={e.cover} size={i < 3 ? 56 : 44} />
                      <div className="min-w-0 flex-1">
                        <p className={`truncate font-extrabold ${i < 3 ? 'text-lg sm:text-2xl' : 'text-base sm:text-xl'}`}>{e.title}</p>
                        <p className="truncate text-sm text-muted sm:text-lg">{e.artist}</p>
                      </div>
                      <span className="shrink-0 text-right">
                        <span className={`block text-2xl font-black tabular-nums sm:text-3xl ${i < 3 ? 'text-accent' : ''}`}>{e.count}</span>
                        <span className="hidden text-xs text-muted uppercase sm:block">{e.count === 1 ? 'petición' : 'peticiones'}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="min-w-0">
              <h2 className="mb-3 text-xl font-extrabold">
                <Slash />
                Últimas peticiones
              </h2>
              <ul className="flex flex-col gap-2">
                {data.recent.map((r, i) => (
                  <li key={`${r.key}-${r.at}-${i}`} className="flex items-center gap-3">
                    <Cover src={r.cover} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{r.title}</p>
                      <p className="truncate text-sm text-muted">{r.artist}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{ago(r.at, now)}</span>
                  </li>
                ))}
                {data.recent.length === 0 && <li className="text-muted">—</li>}
              </ul>
            </section>
          </div>
        </>
      )}
    </PanelShell>
  )
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <p className="text-lg">
      <span className="font-black tabular-nums">{n}</span> <span className="text-muted">{label}</span>
    </p>
  )
}
