// The shared list, the same on both phones.
import { useState } from 'react'
import type { ListEntry, SessionView } from '../../shared/view.ts'
import { useConfig, useDetails } from '../data/client.ts'
import { DetailsSheet } from '../design/DetailsSheet.tsx'
import { MatchList } from '../design/MatchList.tsx'
import { tmdbPoster } from '../design/poster.ts'
import { Screen } from '../design/Screen.tsx'
import { SessionBar } from './SessionBar.tsx'

export function ListScreen({ session }: { session: SessionView }) {
  const imageBase = useConfig()?.imageBase ?? ''
  const entries: ListEntry[] = session.list?.entries ?? []
  const [opened, setOpened] = useState<number>()
  const chosen = entries.find((e) => e.card.movieId === opened)?.card
  const details = useDetails(opened)
  const top = entries[0]?.card

  return (
    <Screen {...(top && { poster: tmdbPoster(imageBase, top.posterPath, 'card') })}>
      <SessionBar sessionId={session.id} />
      <MatchList
        matches={entries.map((e) => ({ card: e.card, superBy: e.superBy, isNew: e.isNew }))}
        partner={session.partner?.name ?? 'The other person'}
        posterFor={(card, use) => tmdbPoster(imageBase, card.posterPath, use)}
        onOpen={setOpened}
      />
      {chosen && (
        <DetailsSheet
          card={chosen}
          {...(details.details && { details: details.details })}
          unavailable={details.failed}
          onClose={() => {
            setOpened(undefined)
          }}
        />
      )}
    </Screen>
  )
}
