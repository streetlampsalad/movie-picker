import type { SessionView } from '../../shared/view.ts'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { TopBar } from '../design/TopBar.tsx'
import { SessionMenu } from './SessionMenu.tsx'

export function PickingScreen({ session }: { session: SessionView }) {
  return (
    <Screen>
      <Page
        heading="What are you in the mood for?"
        top={
          <TopBar>
            <SessionMenu sessionId={session.id} />
          </TopBar>
        }
      >
        <p>Choosing genres and themes arrives in the next update.</p>
      </Page>
    </Screen>
  )
}
