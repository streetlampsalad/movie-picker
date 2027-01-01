import type { ReactNode } from 'react'
import type { Card } from '../../shared/card.ts'
import { Icon } from './Icon.tsx'
import { cardFacts, superBadge, type Who } from './labels.ts'
import styles from './MatchList.module.css'
import type { Poster } from './poster.ts'
import { PosterImage } from './PosterImage.tsx'

export interface Match {
  card: Card
  /** Who gave it their Super Yes. */
  superBy: Who[]
  /** Found in the latest batch. */
  isNew?: boolean
}

/** The shared list: the top pick large, the rest in two columns. Already in order. */
export function MatchList({
  matches,
  partner,
  posterFor,
  onOpen,
  note,
  summary,
  reply,
  children,
}: {
  matches: Match[]
  partner: string
  posterFor: (card: Card, use: 'card' | 'tile') => Poster
  onOpen: (movieId: number) => void
  /** Shown under the heading and read out, such as that the last batch added nothing. */
  note?: string | undefined
  /** Read out when there is no note. */
  summary?: string
  /** Shown by the actions, for what follows a tap on one of them. */
  reply?: string | undefined
  /** Actions under the list. */
  children?: ReactNode
}) {
  const [top, ...rest] = matches

  const entry = (match: Match, use: 'card' | 'tile') => (
    <button
      type="button"
      className={use === 'card' ? styles.hero : styles.tile}
      onClick={() => {
        onOpen(match.card.movieId)
      }}
    >
      <PosterImage
        poster={posterFor(match.card, use)}
        title={match.card.title}
        decorative
        sizes="62vw"
        className={styles.poster}
      />
      <span className={styles.name}>{match.card.title}</span>
      {use === 'card' && <span className={styles.facts}>{cardFacts(match.card)}</span>}
      <span className={styles.badges}>
        {match.isNew && <span className={styles.badge}>New</span>}
        <span className={`${styles.badge} ${match.superBy.length ? styles.starred : ''}`}>
          <Icon name={match.superBy.length ? 'star' : 'yes'} />
          {superBadge(match.superBy, partner)}
        </span>
      </span>
    </button>
  )

  return (
    <div className={styles.scroll} tabIndex={0}>
      <h1 className={styles.heading}>You matched</h1>
      <p role="status" className={note ? styles.note : 'visually-hidden'}>
        {note ?? summary}
      </p>
      {top && entry(top, 'card')}
      <ul className={styles.grid}>
        {rest.map((match) => (
          <li key={match.card.movieId}>{entry(match, 'tile')}</li>
        ))}
      </ul>
      {children && (
        <>
          {/* Always there, so that what appears in it is read out. */}
          <p aria-live="polite" className={styles.reply}>
            {reply}
          </p>
          <div className={styles.foot}>{children}</div>
        </>
      )}
    </div>
  )
}
