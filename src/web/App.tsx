import { applyPending, screenFor } from '../shared/screens.ts'
import { usePending, useRefused, useRetrying, useView } from './data/client.ts'
import { useViewStream } from './data/stream.ts'
import { Notice, Notices } from './design/Notice.tsx'
import { Page } from './design/Page.tsx'
import { Screen } from './design/Screen.tsx'
import { InvitationScreen } from './screens/InvitationScreen.tsx'
import { ListScreen } from './screens/ListScreen.tsx'
import { LobbyScreen } from './screens/LobbyScreen.tsx'
import { NoMatchScreen } from './screens/NoMatchScreen.tsx'
import { PickingScreen } from './screens/PickingScreen.tsx'
import { PreparingScreen } from './screens/PreparingScreen.tsx'
import { SendScreen } from './screens/SendScreen.tsx'
import { StartScreen } from './screens/StartScreen.tsx'
import { SwipeScreen } from './screens/SwipeScreen.tsx'
import { WaitingBatchScreen } from './screens/WaitingBatchScreen.tsx'
import { WaitingPicksScreen } from './screens/WaitingPicksScreen.tsx'

export function App() {
  const server = useView()
  const pending = usePending()
  const connected = useViewStream()
  const retrying = useRetrying()
  const [refused, dismiss] = useRefused()

  return (
    <>
      {server ? <Current view={applyPending(server, pending)} /> : <Connecting />}
      <Notices>
        {(!connected || retrying) && <Notice message="Reconnecting…" />}
        {refused && <Notice message="That change didn’t go through." onDismiss={dismiss} />}
      </Notices>
    </>
  )
}

function Connecting() {
  return (
    <Screen>
      <Page heading="Movie Picker">
        <p>Connecting…</p>
      </Page>
    </Screen>
  )
}

/** The screen is worked out from the view, never stored. */
function Current({ view }: { view: Parameters<typeof screenFor>[0] }) {
  const { session } = view
  if (!session) return <StartScreen view={view} />
  switch (screenFor(view)) {
    case 'lobby':
      return <LobbyScreen session={session} />
    case 'picking':
      return <PickingScreen session={session} />
    case 'waitingPicks':
      return <WaitingPicksScreen session={session} />
    case 'noMatch':
      return <NoMatchScreen session={session} />
    case 'list':
      return <ListScreen session={session} />
    case 'invitation':
      return <InvitationScreen session={session} />
    default: {
      const { batch } = session
      const name = screenFor(view)
      if (batch && name === 'swiping') return <SwipeScreen session={session} batch={batch} />
      if (batch && name === 'send') return <SendScreen session={session} batch={batch} />
      if (batch && name === 'waitingBatch') {
        return <WaitingBatchScreen session={session} batch={batch} />
      }
      return <PreparingScreen session={session} />
    }
  }
}
