import type { Preparing, SessionView } from '../../shared/view.ts'
import { send } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Page } from '../design/Page.tsx'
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

/** Shown while the server finds a batch, and while the phone loads its posters. */
export function PreparingScreen({ session }: { session: SessionView }) {
  const { heading, text } = words(session.preparing)
  return (
    <Screen>
      <Page
        heading={heading}
        top={<SessionBar sessionId={session.id} />}
        footer={
          (session.preparing?.problem || session.preparing?.fromList) && (
            <>
              {session.preparing.problem && (
                <Button
                  variant="primary"
                  onClick={() => {
                    send({ type: 'retry' })
                  }}
                >
                  Try again
                </Button>
              )}
              {/* The list stays usable while more are fetched. */}
              {session.preparing.fromList && (
                <Button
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
