import { useEffect, useRef, useState } from 'react'
import type { Answer, Card } from '../../shared/card.ts'
import { nextUnanswered } from '../../shared/screens.ts'
import type { Batch, Preparing, SessionView } from '../../shared/view.ts'
import { prefetchDetails, send, useConfig, useDetails } from '../data/client.ts'
import { usePostersReady } from '../data/preload.ts'
import { load, save } from '../data/storage.ts'
import { DecisionButtons } from '../design/DecisionButtons.tsx'
import { DetailsSheet } from '../design/DetailsSheet.tsx'
import { tmdbPoster } from '../design/poster.ts'
import { Progress } from '../design/Progress.tsx'
import { Screen } from '../design/Screen.tsx'
import { SuperYesDialog } from '../design/SuperYesDialog.tsx'
import { SwipeDeck, type DeckCard } from '../design/SwipeDeck.tsx'
import { PreparingScreen } from './PreparingScreen.tsx'
import { SessionMenu } from './SessionMenu.tsx'
import styles from './screens.module.css'

/** The wait for a batch and its posters, and then its cards. */
export function SwipeScreen({ session }: { session: SessionView }) {
  // Until the phase is swiping, a batch in the view is the last one, and the next is on its way.
  const batch = session.phase === 'swiping' ? session.batch : null
  const imageBase = useConfig()?.imageBase
  const posterOf = (card: Card) => tmdbPoster(imageBase ?? '', card.posterPath, 'card')
  const ready = usePostersReady(
    `${session.id}:${String(batch?.number ?? 0)}`,
    batch && imageBase !== undefined ? batch.movies.map(posterOf) : undefined,
  )
  // What the server last said about the wait. It stops saying once it has the batch, and the
  // posters are still to come, so the screen carries on from here.
  const [waited, setWaited] = useState(session.preparing)
  if (session.preparing && session.preparing !== waited) setWaited(session.preparing)
  if (!batch || !ready) {
    const preparing = session.preparing ?? (waited && arrived(waited))
    return <PreparingScreen session={session} preparing={preparing} />
  }
  // A new batch starts afresh, even if this phone missed everything between the two.
  return <Deck key={batch.number} session={session} batch={batch} posterOf={posterOf} />
}

/** The wait once the movies are here: a problem is over, and a long wait still says so. */
function arrived(waited: Preparing): Preparing {
  return { ...waited, delayed: waited.delayed || waited.problem !== null, problem: null }
}

function Deck({
  session,
  batch,
  posterOf,
}: {
  session: SessionView
  batch: Batch
  posterOf: (card: Card) => DeckCard['poster']
}) {
  const position = nextUnanswered(batch)
  const total = batch.movies.length
  const [exit, setExit] = useState<Answer | null>(null)
  const [opened, setOpened] = useState<number>()
  const [confirming, setConfirming] = useState<number>()
  const [hint, setHint] = useState(() => !load('hintSeen', false))
  // A double tap lands before the next card is drawn. It must not count twice.
  const done = useRef('')

  const deckCard = (index: number): DeckCard | undefined => {
    const card = batch.movies[index]
    return card && { card, poster: posterOf(card) }
  }
  const current = deckCard(position)
  const next = deckCard(position + 1)
  const details = useDetails(opened)

  useEffect(() => {
    // Seen once on this phone, whether or not anything is answered.
    if (hint) save('hintSeen', true)
  }, [hint])

  const answer = (given: Answer) => {
    const key = `${String(position)}:answer`
    if (done.current === key) return
    done.current = key
    setHint(false)
    setOpened(undefined)
    setConfirming(undefined)
    setExit(given)
    send({ type: 'answer', batch: batch.number, position, answer: given })
  }
  const undo = () => {
    const key = `${String(position)}:undo`
    if (done.current === key) return
    done.current = key
    setExit(null)
    send({ type: 'undo', batch: batch.number, position: position - 1 })
  }
  const more = () => {
    if (!current) return
    setOpened(current.card.movieId)
    if (next) prefetchDetails(next.card.movieId)
  }
  // Never a swipe: a Super Yes is asked for, then confirmed.
  const used = session.me.superYes?.title
  const buttons = (
    <DecisionButtons
      onAnswer={answer}
      onSuper={() => {
        setConfirming(current?.card.movieId)
      }}
      {...(used !== undefined && { superUsedOn: used })}
    />
  )

  return (
    <Screen {...(current && { poster: current.poster })}>
      <h1 className="visually-hidden">Choose movies</h1>
      <Progress answered={position} total={total} onUndo={undo}>
        <SessionMenu sessionId={session.id} />
      </Progress>
      {hint && position === 0 && <p className={styles.hint}>Swipe right for yes, left for no.</p>}
      <SwipeDeck current={current} next={next} exit={exit} onAnswer={answer} onMore={more} />
      {buttons}
      {current && opened === current.card.movieId && (
        <DetailsSheet
          card={current.card}
          {...(details.details && { details: details.details })}
          unavailable={details.failed}
          onClose={() => {
            setOpened(undefined)
          }}
        >
          {buttons}
        </DetailsSheet>
      )}
      {current && confirming === current.card.movieId && (
        <SuperYesDialog
          title={current.card.title}
          partner={session.partner?.name ?? 'the other person'}
          onConfirm={() => {
            answer('super')
          }}
          onCancel={() => {
            setConfirming(undefined)
          }}
        />
      )}
    </Screen>
  )
}
