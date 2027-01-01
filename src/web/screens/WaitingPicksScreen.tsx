import type { SessionView } from '../../shared/view.ts'
import { send } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { TopBar } from '../design/TopBar.tsx'
import { SessionMenu } from './SessionMenu.tsx'

export function WaitingPicksScreen({ session }: { session: SessionView }) {
  const partner = session.partner?.name ?? 'The other person'
  return (
    <Screen>
      <Page
        heading="Picks are in"
        top={
          <TopBar>
            <SessionMenu sessionId={session.id} />
          </TopBar>
        }
        footer={
          <Button
            onClick={() => {
              send({ type: 'editPicks' })
            }}
          >
            Change picks
          </Button>
        }
      >
        <p role="status">{partner} is still choosing.</p>
      </Page>
    </Screen>
  )
}
