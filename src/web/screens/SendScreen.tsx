import type { Batch, SessionView } from '../../shared/view.ts'
import { send, usePending } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { SessionBar } from './SessionBar.tsx'

export function SendScreen({ session, batch }: { session: SessionView; batch: Batch }) {
  const sending = usePending().some((p) => p.action.type === 'send')
  const total = batch.movies.length
  return (
    <Screen>
      <Page
        heading={`That’s all ${String(total)}`}
        top={<SessionBar sessionId={session.id} />}
        footer={
          <>
            <Button
              variant="primary"
              disabled={sending}
              onClick={() => {
                send({ type: 'send', batch: batch.number })
              }}
            >
              {sending ? 'Sending' : 'Send my answers'}
            </Button>
            <Button
              disabled={sending}
              onClick={() => {
                send({ type: 'undo', batch: batch.number, position: total - 1 })
              }}
            >
              Undo
            </Button>
          </>
        }
      >
        <p>Your answers stay private until you have both sent them.</p>
      </Page>
    </Screen>
  )
}
