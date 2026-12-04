/**
 * Clave de "misma canción": Deezer repite una canción con varios ids (single, álbum,
 * recopilatorio, remaster…). Agrupamos por artista principal + título normalizado
 * para que los votos no se repartan. Los remixes siguen contando como canción aparte.
 */
const NOISE = /^(\d{4} )?(remaster(ed)?|remasterizad[ao])( \d{4})?( version)?$|^(radio|single|album|original) (edit|version|mix)$|^(explicit|clean|explicit version)$|^remastered version$/

const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/&/g, ' and ')

const tidy = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function songKey(t: { title: string; artist: string }): string {
  let title = fold(t.title)
  // "(Remastered 2009)", "[Radio Edit]"
  title = title.replace(/[([]([^)\]]*)[)\]]/g, (m, inner: string) => (NOISE.test(tidy(inner)) ? ' ' : m))
  // "Song - 2004 Remaster"
  title = title.replace(/ - ([^-]+)$/, (m, tail: string) => (NOISE.test(tidy(tail)) ? '' : m))
  const artist = fold(t.artist).split(/,| feat\.? | ft\.? | x /)[0]
  return `${tidy(artist)}|${tidy(title)}`
}

/** Sube los resultados cuyo artista aparece en la búsqueda ("danza kuduro don omar"). */
export function rerank<T extends { artist: string }>(query: string, tracks: T[]): T[] {
  const q = ` ${tidy(fold(query))} `
  const hit = (t: T) => q.includes(` ${tidy(fold(t.artist))} `)
  return [...tracks.filter(hit), ...tracks.filter((t) => !hit(t))]
}
