// The shared list, the same on both phones.
import { useState } from 'react'
import type { ListEntry, SessionView } from '../../shared/view.ts'
import { send, useConfig, useDetails, useWatchOptions } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { DetailsSheet } from '../design/DetailsSheet.tsx'
import { MatchList } from '../design/MatchList.tsx'
import { tmdbPoster } from '../design/poster.ts'
import { Screen } from '../design/Screen.tsx'
import { WhereToWatch } from '../design/WhereToWatch.tsx'
import { SessionBar } from './SessionBar.tsx'
import { noMoreWords } from './years.ts'

export function ListScreen({ session }: { session: SessionView }) {
  const imageBase = useConfig()?.imageBase ?? ''
  const entries: ListEntry[] = session.list?.entries ?? []
  const [opened, setOpened] = useState<number>()
  const chosen = entries.find((e) => e.card.movieId === opened)?.card
  const details = useDetails(opened)
  const watch = useWatchOptions(opened)
  const top = entries[0]?.card
  const partner = session.partner?.name ?? 'The other person'
  const { batch, askedMore } = session
  const count = `${String(entries.length)} movie${entries.length === 1 ? '' : 's'} on your list.`

  /** How asking to find more is going. */
  const reply = () => {
    if (askedMore === 'me') return `Waiting for ${partner}.`
    if (session.stayNotice) return `${partner} wants to stay with this list.`
    return undefined
  }

  /** What the last search for more came to, if that needs saying. */
  const note = () => {
    if (session.noMoreMovies) return noMoreWords(session.decades)
    if (session.list?.nothingNew) return 'No new matches that time.'
    return undefined
  }

  return (
    <Screen {...(top && { poster: tmdbPoster(imageBase, top.posterPath, 'card') })}>
      <SessionBar sessionId={session.id} />
      <MatchList
        matches={entries.map((e) => ({ card: e.card, superBy: e.superBy, isNew: e.isNew }))}
        partner={partner}
        note={note()}
        summary={count}
        reply={reply()}
        posterFor={(card, use) => tmdbPoster(imageBase, card.posterPath, use)}
        onOpen={setOpened}
      >
        {batch &&
          (askedMore === 'me' ? (
            <Button
              onClick={() => {
                send({ type: 'cancelMore', batch: batch.number })
              }}
            >
              Cancel
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => {
                send({ type: 'askMore', batch: batch.number })
              }}
            >
              Find more
            </Button>
          ))}
      </MatchList>
      {chosen && (
        <DetailsSheet
          card={chosen}
          {...(details.details && { details: details.details })}
          unavailable={details.failed}
          extra={
            <WhereToWatch
              {...(watch.options && { options: watch.options })}
              unavailable={watch.failed}
              logoFor={(path) => `${imageBase}/w92${path}`}
            />
          }
          onClose={() => {
            setOpened(undefined)
          }}
        />
      )}
    </Screen>
  )
}
