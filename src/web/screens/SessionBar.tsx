// The top of every screen of a session that is not the swipe deck.
import { TopBar } from '../design/TopBar.tsx'
import { SessionMenu } from './SessionMenu.tsx'

export function SessionBar({ sessionId }: { sessionId: string }) {
  return (
    <TopBar>
      <SessionMenu sessionId={sessionId} />
    </TopBar>
  )
}
