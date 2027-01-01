import {
  AnimatePresence,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Answer, Card } from '../../shared/card.ts'
import { Icon } from './Icon.tsx'
import { MovieCard } from './MovieCard.tsx'
import type { Poster } from './poster.ts'
import styles from './SwipeDeck.module.css'
import { swipeAnswer } from './swipe.ts'
import { CARD_SECONDS } from './tokens.ts'
import { loadPosterHue } from './usePosterHue.ts'

export interface DeckCard {
  card: Card
  poster: Poster
}

interface Props {
  /** Left out once every card is answered. */
  current?: DeckCard
  /** Shown behind while the current card is dragged, and loaded ahead of time. */
  next?: DeckCard
  /** The answer that moved the deck to `current`. Null after undo, or on first showing. */
  exit: Answer | null
  onAnswer: (answer: 'yes' | 'no') => void
  onMore: () => void
  /** What takes the cards' place when there is no current one. */
  children?: ReactNode
}

/** How far off screen a card goes, in pixels. */
const OFF = { x: 600, y: 900 }

/**
 * The cards to decide on, one at a time. Drag right for yes and left for no. It draws the movement
 * only: the owner records answers and says which card is current, so undo is just an earlier card.
 */
export function SwipeDeck({ current, next, exit, onAnswer, onMore, children }: Props) {
  const [dragging, setDragging] = useState(false)
  // A movie that comes back by undo is a new card, even if its old one is still leaving.
  const id = current?.card.movieId
  const [turn, setTurn] = useState({ id, count: 0 })
  if (turn.id !== id) setTurn({ id, count: turn.count + 1 })
  const nextColour = next?.poster.colourSrc ?? next?.poster.src
  useEffect(() => {
    if (nextColour) void loadPosterHue(nextColour)
  }, [nextColour])

  return (
    <div className={styles.deck}>
      {next && (
        <div
          key={next.card.movieId}
          className={styles.under}
          style={{ visibility: dragging ? 'visible' : 'hidden' }}
          aria-hidden="true"
          inert
        >
          <MovieCard card={next.card} poster={next.poster} />
        </div>
      )}
      {!current && children}
      <AnimatePresence custom={exit}>
        {current && (
          <TopCard
            key={`${String(turn.id)}:${String(turn.count)}`}
            item={current}
            entering={exit !== null}
            onAnswer={onAnswer}
            onMore={onMore}
            onDragging={setDragging}
          />
        )}
      </AnimatePresence>
      <p className="visually-hidden" aria-live="polite">
        {current?.card.title}
      </p>
    </div>
  )
}

function TopCard({
  item,
  entering,
  onAnswer,
  onMore,
  onDragging,
}: {
  item: DeckCard
  entering: boolean
  onAnswer: Props['onAnswer']
  onMore: () => void
  onDragging: (dragging: boolean) => void
}) {
  const present = useIsPresent()
  const reduced = useReducedMotion()
  const element = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)
  const [fadeIn] = useState(entering)
  const x = useMotionValue(0)
  const rotate = useTransform(x, (value) => (reduced ? 0 : value / 28))
  const yes = useTransform(x, [0, 110], [0, 1])
  const no = useTransform(x, [-110, 0], [1, 0])

  const variants: Variants = {
    leave: (answer: Answer | null) => {
      if (!answer) return { opacity: 0, transition: { duration: 0 } }
      if (reduced) return { opacity: 0, transition: { duration: CARD_SECONDS.fade } }
      const fly =
        answer === 'super' ? { y: -OFF.y, scale: 0.9 } : { x: answer === 'yes' ? OFF.x : -OFF.x }
      return { ...fly, opacity: 0, transition: { duration: CARD_SECONDS.fly, ease: 'easeIn' } }
    },
  }

  return (
    <motion.div
      ref={element}
      className={`${styles.top ?? ''} ${fadeIn ? (styles.entering ?? '') : ''}`}
      data-testid={present ? 'top-card' : 'leaving-card'}
      inert={!present}
      style={{ x, rotate, zIndex: present ? 1 : 2 }}
      variants={variants}
      exit="leave"
      drag={present ? 'x' : false}
      dragSnapToOrigin
      dragMomentum={false}
      onPointerDown={() => {
        dragged.current = false
      }}
      onDragStart={() => {
        dragged.current = true
        onDragging(true)
      }}
      onDragEnd={(_, info) => {
        onDragging(false)
        const answer = swipeAnswer(info.offset, info.velocity, element.current?.offsetWidth ?? 0)
        if (answer) onAnswer(answer)
      }}
      onClick={(event) => {
        const onButton = (event.target as Element).closest('button')
        if (!dragged.current && !onButton) onMore()
      }}
    >
      <MovieCard
        card={item.card}
        poster={item.poster}
        onMore={onMore}
        stamps={
          <>
            <motion.span className={`${styles.stamp} ${styles.yes}`} style={{ opacity: yes }}>
              <Icon name="yes" /> YES
            </motion.span>
            <motion.span className={`${styles.stamp} ${styles.no}`} style={{ opacity: no }}>
              <Icon name="no" /> NO
            </motion.span>
          </>
        }
      />
    </motion.div>
  )
}
