import type { Batch, SessionView } from '../../shared/view.ts'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { SessionBar } from './SessionBar.tsx'

export function WaitingBatchScreen({ session, batch }: { session: SessionView; batch: Batch }) {
  const { partner } = session
  const total = batch.movies.length
  const name = partner?.name ?? 'The other person'
  const progress = partner?.sent
    ? `${name} has sent too.`
    : `${name} is on ${String(Math.min((partner?.answered ?? 0) + 1, total))} of ${String(total)}.`
  return (
    <Screen>
      <Page heading="Sent" top={<SessionBar sessionId={session.id} />}>
        <p role="status">{progress}</p>
      </Page>
    </Screen>
  )
}
