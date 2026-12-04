import { describe, expect, it } from 'vitest'
import { rerank, songKey } from './song'

const k = (title: string, artist = 'X') => songKey({ title, artist })

describe('songKey', () => {
  it('ignora mayúsculas, tildes y signos', () => {
    expect(k('DESPECHÁ', 'ROSALÍA')).toBe(k('Despecha', 'Rosalia'))
    expect(k('Mr. Brightside')).toBe(k('Mr Brightside'))
  })
  it('junta remasters y versiones de radio', () => {
    expect(k('September (Remastered 2009)')).toBe(k('September'))
    expect(k('Gasolina - 2004 Remaster')).toBe(k('Gasolina'))
    expect(k('Blinding Lights [Radio Edit]')).toBe(k('Blinding Lights'))
    expect(k('Tusa (Explicit)')).toBe(k('Tusa'))
  })
  it('mantiene separados los remixes y otros artistas', () => {
    expect(k('Danza Kuduro (Tiësto Remix)')).not.toBe(k('Danza Kuduro'))
    expect(k('Danza Kuduro', 'Don Omar')).not.toBe(k('Danza Kuduro', 'Lucenzo'))
  })
  it('usa solo el artista principal', () => {
    expect(k('Tusa', 'KAROL G, Nicki Minaj')).toBe(k('Tusa', 'Karol G'))
  })
})

describe('rerank', () => {
  it('prioriza el artista escrito en la búsqueda, sin perder el resto', () => {
    const r = rerank('danza kuduro don omar', [
      { title: 'Danza Kuduro (Original Mix)', artist: 'Don Lore V' },
      { title: 'Danza Kuduro', artist: 'Don Omar' },
      { title: 'Danza Kuduro', artist: 'Lucenzo' },
    ])
    expect(r.map((t) => t.artist)).toEqual(['Don Omar', 'Don Lore V', 'Lucenzo'])
  })

  it('no sube un artista que se llama como la canción buscada', () => {
    const r = rerank('gasolina', [
      { title: 'This Time of Year', artist: 'Gasolina' },
      { title: 'Gasolina', artist: 'Daddy Yankee' },
    ])
    expect(r[0].artist).toBe('Gasolina') // se respeta el orden de Deezer
    expect(rerank('gasolina daddy yankee', r)[0].artist).toBe('Daddy Yankee')
  })
})
