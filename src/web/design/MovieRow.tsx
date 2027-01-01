import type { ReactNode } from 'react'
import styles from './MovieRow.module.css'
import type { Poster } from './poster.ts'
import { PosterImage } from './PosterImage.tsx'

/** Movies named one under another, such as search results. */
export function MovieList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className={styles.list} aria-label={label}>
      {children}
    </ul>
  )
}

/** One movie: a small poster, its title and year, and underneath what can be done with it. */
export function MovieRow({
  title,
  year,
  poster,
  children,
}: {
  title: string
  year?: number | undefined
  poster: Poster
  children?: ReactNode
}) {
  return (
    <li className={styles.row}>
      <PosterImage poster={poster} title={title} decorative className={styles.poster} />
      <div className={styles.name}>
        <p className={styles.title}>{title}</p>
        {year !== undefined && <p className={styles.year}>{year}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </li>
  )
}
