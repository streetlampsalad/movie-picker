import { useState, type ReactNode } from 'react'
import type { Poster } from './poster.ts'
import styles from './PosterImage.module.css'

/**
 * A whole poster, never cropped, in a 2:3 box that is there before the picture is. With no picture,
 * the title stands in for it.
 */
export function PosterImage({
  poster,
  title,
  decorative = false,
  sizes,
  className,
  children,
}: {
  poster: Poster
  title: string
  /** True where the title is already written beside the poster. */
  decorative?: boolean
  sizes?: string
  className?: string
  children?: ReactNode
}) {
  const [failed, setFailed] = useState<string>()
  const shown = poster.src && failed !== poster.src
  return (
    <span className={[styles.poster, className].filter(Boolean).join(' ')}>
      {shown ? (
        <img
          // The same request as the colour sample makes, so that the browser can share it.
          crossOrigin="anonymous"
          src={poster.src}
          srcSet={poster.srcSet}
          sizes={poster.srcSet ? sizes : undefined}
          alt={decorative ? '' : title}
          draggable={false}
          onError={() => {
            setFailed(poster.src)
          }}
        />
      ) : (
        <span className={styles.missing} aria-hidden={decorative}>
          {title}
        </span>
      )}
      {children}
    </span>
  )
}
