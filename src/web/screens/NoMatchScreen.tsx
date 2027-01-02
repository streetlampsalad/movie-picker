// A batch with no shared yes. Nothing here says what either person answered.
import type { SessionView } from '../../shared/view.ts'
import { send } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { SessionBar } from './SessionBar.tsx'
import { yearsWords } from './years.ts'

function words({ me, partner }: SessionView): string {
  const name = partner?.name ?? 'The other person'
  if (partner && !partner.picksDone) return `${name} is still choosing.`
  if (me.nextReady) return `Waiting for ${name}.`
  if (partner?.nextReady) return `${name} is ready for the next batch.`
  return 'Nothing in that batch got a yes from both of you. Try another, or change your picks.'
}

export function NoMatchScreen({ session }: { session: SessionView }) {
  const { batch } = session
  return (
    <Screen>
      <Page
        heading="No match yet"
        top={<SessionBar sessionId={session.id} />}
        footer={
          <>
            {!session.me.nextReady && batch && (
              <Button
                variant="primary"
                onClick={() => {
                  send({ type: 'nextBatch', batch: batch.number })
                }}
              >
                Next batch
              </Button>
            )}
            <Button
              onClick={() => {
                send({ type: 'editPicks' })
              }}
            >
              Change picks
            </Button>
          </>
        }
      >
        <p role="status">{words(session)}</p>
        <p aria-live="polite">{yearsWords(session.decades)}</p>
      </Page>
    </Screen>
  )
}
