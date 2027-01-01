// Where a movie's poster comes from: docs/technical-spec.md#what-is-called-when.

export interface Poster {
  /** Missing when TMDB has no poster. */
  src?: string
  srcSet?: string
  /** A small copy of the same picture, to take the screen's colour from. */
  colourSrc?: string
}

/** How wide a card's poster is drawn, so that the browser picks the same file each time. */
export const CARD_SIZES = '(max-width: 500px) 90vw, 400px'

const SIZES = { card: 'w500', tile: 'w342', thumb: 'w185' } as const

/** A TMDB poster for a large card or a tile in the list. Both phones sample the same small copy. */
export function tmdbPoster(
  imageBase: string,
  posterPath: string | undefined,
  use: keyof typeof SIZES,
): Poster {
  if (!posterPath) return {}
  const at = (size: string) => `${imageBase}/${size}${posterPath}`
  return {
    src: at(SIZES[use]),
    ...(use === 'card' && { srcSet: `${at('w500')} 500w, ${at('w780')} 780w` }),
    colourSrc: at('w92'),
  }
}
