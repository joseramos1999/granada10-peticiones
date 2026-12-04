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

/**
 * Sube los resultados cuando la búsqueda es "título + artista" ("danza kuduro don omar").
 * Solo si, quitando el artista, lo que queda está en el título: así "gasolina" no sube
 * canciones de un artista que se llame Gasolina.
 */
export function rerank<T extends { title: string; artist: string }>(query: string, tracks: T[]): T[] {
  const q = ` ${tidy(fold(query))} `
  const hit = (t: T) => {
    const artist = ` ${tidy(fold(t.artist))} `
    if (artist.trim() === '' || !q.includes(artist)) return false
    const rest = q.replace(artist, ' ').trim().split(' ').filter(Boolean)
    const title = tidy(fold(t.title))
    return rest.length > 0 && rest.every((w) => title.includes(w))
  }
  return [...tracks.filter(hit), ...tracks.filter((t) => !hit(t))]
}
