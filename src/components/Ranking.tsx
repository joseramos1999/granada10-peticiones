import type { RankingEntry, Track } from '../../shared/types'
import { useT } from '../i18n'
import { Cover, Slash } from './ui'

export function Ranking({
  entries,
  title,
  requested,
  canRequest,
  highlightId,
  onPlusOne,
}: {
  entries: RankingEntry[]
  title: string
  requested: string[]
  canRequest: boolean
  highlightId: string | null
  onPlusOne: (t: Track) => void
}) {
  const { t } = useT()
  return (
    <section id="ranking" aria-labelledby="ranking-title" className="scroll-mt-28">
      <h2 id="ranking-title" className="mb-3 text-lg font-extrabold">
        <Slash />
        {title}
      </h2>
      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">{t.rankingEmpty}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {entries.map((e, i) => {
            const mine = requested.includes(e.key)
            return (
              <li
                key={e.key}
                data-song={e.key}
                className={`flex items-center gap-3 rounded-xl px-2 py-2 ${i < 3 ? 'bg-panel' : ''} ${
                  highlightId === e.key ? 'anim-flash' : ''
                }`}
              >
                <span
                  className={`w-7 shrink-0 text-center text-xl font-black tabular-nums ${
                    i < 3 ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {i + 1}
                </span>
                <Cover src={e.cover} size={i < 3 ? 52 : 44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{e.title}</p>
                  <p className="flex gap-1 text-sm text-muted">
                    <span className="truncate">{e.artist}</span>
                    <span className="shrink-0 text-white/80">· {t.requests(e.count)}</span>
                  </p>
                </div>
                {mine ? (
                  <span className="shrink-0 rounded-full border border-accent/50 px-2.5 py-1 text-xs font-bold text-accent">
                    {t.yours}
                  </span>
                ) : (
                  canRequest && (
                    <button
                      onClick={() => onPlusOne(e)}
                      aria-label={t.plusOneLabel(e.title)}
                      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-sm font-extrabold text-accent transition active:scale-90 active:bg-accent active:text-black"
                    >
                      +1
                    </button>
                  )
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
