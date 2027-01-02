import type { Preparing, SessionView } from '../../shared/view.ts'
import { send } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Page } from '../design/Page.tsx'
import { Popcorn } from '../design/Popcorn.tsx'
import { Screen } from '../design/Screen.tsx'
import { SessionBar } from './SessionBar.tsx'

const PROBLEMS = {
  busy: {
    heading: 'TMDB is busy',
    text: 'The movie service asked the app to wait. It is still trying, and your picks are safe.',
  },
  unreachable: {
    heading: 'Can’t reach TMDB',
    text: 'The app is still trying, and your picks are safe.',
  },
}

function words(preparing: Preparing | null) {
  if (preparing?.problem) return PROBLEMS[preparing.problem]
  return {
    heading: preparing?.delayed ? 'Still getting movies' : 'Getting movies',
    text: 'This usually takes a few seconds.',
  }
}

/**
 * Shown while the server finds a batch, and while the phone loads its posters. `preparing` is what
 * to say, and `session.preparing` is null once the batch has arrived.
 */
export function PreparingScreen({
  session,
  preparing,
}: {
  session: SessionView
  preparing: Preparing | null
}) {
  const { heading, text } = words(preparing)
  return (
    <Screen>
      <Page
        heading={heading}
        art={<Popcorn />}
        top={<SessionBar sessionId={session.id} />}
        footer={
          (preparing?.problem || preparing?.fromList) && (
            <>
              {preparing.problem && (
                <Button
                  variant="primary"
                  onClick={() => {
                    send({ type: 'retry' })
                  }}
                >
                  Try again
                </Button>
              )}
              {/* The list stays usable while more are fetched. Once they are here it is too late,
                  and the button stays put so that nothing on the screen moves. */}
              {preparing.fromList && (
                <Button
                  disabled={!session.preparing}
                  onClick={() => {
                    send({ type: 'backToList' })
                  }}
                >
                  Back to the list
                </Button>
              )}
            </>
          )
        }
      >
        <p role="status">{text}</p>
      </Page>
    </Screen>
  )
}
