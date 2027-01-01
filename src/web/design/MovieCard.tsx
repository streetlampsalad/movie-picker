import type { ReactNode } from 'react'
import type { Card } from '../../shared/card.ts'
import { cardFacts } from './labels.ts'
import styles from './MovieCard.module.css'
import type { Poster } from './poster.ts'
import { PosterImage } from './PosterImage.tsx'

/** The card to decide on: mostly poster, with no text over it. */
export function MovieCard({
  card,
  poster,
  onMore,
  stamps,
}: {
  card: Card
  poster: Poster
  /** Leave out to draw a card that cannot be opened, such as the one waiting behind. */
  onMore?: () => void
  /** Drawn over the poster while it is being dragged. */
  stamps?: ReactNode
}) {
  return (
    <article className={styles.card}>
      <div className={styles.posterBox}>
        <PosterImage
          poster={poster}
          title={card.title}
          sizes="(max-width: 500px) 90vw, 400px"
          className={styles.poster}
        >
          {stamps}
        </PosterImage>
      </div>
      <div className={styles.info}>
        {card.addedByMe && <p className={styles.added}>You added this</p>}
        <h2 className={styles.title}>{card.title}</h2>
        <p className={styles.facts}>{cardFacts(card)}</p>
        <p className={styles.blurb}>{card.overview}</p>
        {onMore && (
          <button type="button" className={styles.more} onClick={onMore}>
            More
          </button>
        )}
      </div>
    </article>
  )
}
