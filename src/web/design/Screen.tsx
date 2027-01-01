import type { CSSProperties, ReactNode } from 'react'
import { posterTheme, type PosterHue } from './colour.ts'
import type { Poster } from './poster.ts'
import styles from './Screen.module.css'
import { usePosterHue } from './usePosterHue.ts'

/** A full screen, painted with the colour of the movie it is about. */
export function Screen({ poster, children }: { poster?: Poster; children: ReactNode }) {
  const colour = usePosterHue(poster?.colourSrc ?? poster?.src)
  return (
    <main
      className={styles.screen}
      style={themeStyle(colour)}
      data-colour={colour.pending ? 'pending' : 'ready'}
    >
      {children}
    </main>
  )
}

/** The custom properties that tokens.css builds the poster's colours from. */
export function themeStyle(colour: PosterHue): CSSProperties {
  const theme = posterTheme(colour)
  return {
    '--poster-h': theme.hue,
    '--poster-s': `${String(theme.sat)}%`,
    '--poster-top': `${String(theme.top)}%`,
    '--poster-sheet': `${String(theme.sheet)}%`,
    '--poster-bottom': `${String(theme.bottom)}%`,
  } as CSSProperties
}
