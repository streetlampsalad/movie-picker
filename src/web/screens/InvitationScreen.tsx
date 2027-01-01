// The other person would like to find more than is on the list.
import type { SessionView } from '../../shared/view.ts'
import { send } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { SessionBar } from './SessionBar.tsx'

export function InvitationScreen({ session }: { session: SessionView }) {
  const batch = session.batch?.number
  const partner = session.partner?.name ?? 'The other person'
  const reply = (type: 'askMore' | 'stay') => {
    if (batch !== undefined) send({ type, batch })
  }
  return (
    <Screen>
      <Page
        heading="Find more?"
        top={<SessionBar sessionId={session.id} />}
        footer={
          <>
            <Button
              variant="primary"
              onClick={() => {
                reply('askMore')
              }}
            >
              Find more
            </Button>
            <Button
              onClick={() => {
                reply('stay')
              }}
            >
              Stay on the list
            </Button>
          </>
        }
      >
        <p role="status">{partner} would like to see more movies.</p>
      </Page>
    </Screen>
  )
}
