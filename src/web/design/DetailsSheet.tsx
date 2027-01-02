import { useId, type ReactNode } from 'react'
import type { Card, Details } from '../../shared/card.ts'
import styles from './DetailsSheet.module.css'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'
import { cardFacts } from './labels.ts'

/**
 * Everything about one movie, over the screen it was opened from. Until the details arrive, or if
 * they cannot be fetched, it shows what the card already has.
 */
export function DetailsSheet({
  card,
  details,
  unavailable = false,
  onClose,
  extra,
  children,
}: {
  card: Card
  details?: Details
  /** The details could not be fetched. What the card shows stays. */
  unavailable?: boolean
  onClose: () => void
  /** More about the movie, under its description. */
  extra?: ReactNode
  /** Stays at the bottom, such as the buttons to answer with. */
  children?: ReactNode
}) {
  const heading = useId()
  const rows: [string, string | undefined][] = [
    ['Director', details?.director],
    ['Cast', details?.cast.join(', ')],
    ['Genres', card.genres.join(', ')],
    ['TMDB score', card.score === undefined ? undefined : `${card.score.toFixed(1)} / 10`],
  ]
  return (
    <Dialog labelledBy={heading} className={styles.sheet} onClose={onClose}>
      <div className={styles.column}>
        <header className={styles.head}>
          <h2 id={heading}>{card.title}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <Icon name="no" />
          </button>
        </header>
        {/* Focusable, so that a keyboard can scroll a long description. */}
        <div className={styles.body} tabIndex={0}>
          <p className={styles.facts}>{cardFacts({ ...card, genres: [] })}</p>
          <p>{card.overview}</p>
          {unavailable && <p role="status">More details are unavailable right now.</p>}
          {extra}
          <dl>
            {rows.map(
              ([name, value]) =>
                value && (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
          {details?.trailerUrl && (
            <a
              className={styles.trailer}
              href={details.trailerUrl}
              target="_blank"
              rel="noreferrer"
            >
              Watch trailer
            </a>
          )}
        </div>
        {children}
      </div>
    </Dialog>
  )
}
