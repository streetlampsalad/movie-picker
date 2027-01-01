import type { SessionView } from '../../shared/view.ts'
import { Page } from '../design/Page.tsx'
import { Screen } from '../design/Screen.tsx'
import { TopBar } from '../design/TopBar.tsx'
import { SessionMenu } from './SessionMenu.tsx'

export function PreparingScreen({ session }: { session: SessionView }) {
  return (
    <Screen>
      <Page
        heading="Getting movies"
        top={
          <TopBar>
            <SessionMenu sessionId={session.id} />
          </TopBar>
        }
      >
        <p>Showing the movies arrives in the next update.</p>
      </Page>
    </Screen>
  )
}
