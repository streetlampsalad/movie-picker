import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { NAME_LENGTH, type View } from '../../shared/view.ts'
import { api, Refused } from '../data/api.ts'
import { acceptView } from '../data/client.ts'
import { load, save } from '../data/storage.ts'
import { Button } from '../design/Button.tsx'
import { Notice, Notices } from '../design/Notice.tsx'
import { Page } from '../design/Page.tsx'
import { Panel, PanelRow } from '../design/Panel.tsx'
import { Screen } from '../design/Screen.tsx'
import { TextField } from '../design/TextField.tsx'
import { AboutPanel } from './AboutPanel.tsx'

export function StartScreen({ view }: { view: View }) {
  const [known] = useState(() => load('name', ''))
  const [typed, setTyped] = useState('')
  const [read, setRead] = useState(() => load('noticeRead', ''))
  const [panel, setPanel] = useState<'about' | 'replace' | null>(null)
  const name = known || typed.trim()
  const { open } = view

  const enter = useMutation({
    mutationFn: ({ path, replace }: { path: string; replace?: string }) =>
      api<{ view: View }>('POST', path, { name, ...(replace && { replace }) }),
    networkMode: 'always',
    onMutate: () => {
      save('name', name)
      setPanel(null)
    },
    onSuccess: (data) => {
      acceptView(data.view)
    },
    // Such as another phone starting first: the view says what there is now.
    onError: (error) => {
      const view = error instanceof Refused ? (error.body as { view?: View } | null)?.view : null
      if (view) acceptView(view)
    },
  })
  const blocked = !name || enter.isPending
  const close = () => {
    setPanel(null)
  }

  return (
    <Screen>
      <Page
        heading="Movie Picker"
        footer={
          <Button
            onClick={() => {
              setPanel('about')
            }}
          >
            About
          </Button>
        }
      >
        <p>Pick a movie together, each on your own phone.</p>
        {!known && (
          <TextField label="Your name" value={typed} onChange={setTyped} maxLength={NAME_LENGTH} />
        )}
        {!open && (
          <Button
            variant="primary"
            disabled={blocked}
            onClick={() => {
              enter.mutate({ path: '/api/sessions' })
            }}
          >
            Start a session
          </Button>
        )}
        {open && !open.full && (
          <Button
            variant="primary"
            disabled={blocked}
            onClick={() => {
              enter.mutate({ path: `/api/sessions/${open.sessionId}/join` })
            }}
          >
            Join {open.startedBy}’s session
          </Button>
        )}
        {open?.full && (
          <>
            <p>Two people are already in a session.</p>
            <Button
              variant="primary"
              disabled={blocked}
              onClick={() => {
                setPanel('replace')
              }}
            >
              Start a new session
            </Button>
          </>
        )}
      </Page>
      <Notices>
        {view.notice && view.notice.sessionId !== read && (
          <Notice
            message="A new session was started on another phone, so yours ended."
            onDismiss={() => {
              save('noticeRead', view.notice?.sessionId)
              setRead(view.notice?.sessionId ?? '')
            }}
          />
        )}
        {enter.error && !(enter.error instanceof Refused) && (
          <Notice message="Could not reach the app. Try again." />
        )}
      </Notices>
      {panel === 'about' && <AboutPanel onClose={close} />}
      {panel === 'replace' && open && (
        <Panel heading="Start a new session?" onClose={close}>
          <p>This ends the one in progress.</p>
          <PanelRow>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                enter.mutate({ path: '/api/sessions', replace: open.sessionId })
              }}
            >
              Start new
            </Button>
          </PanelRow>
        </Panel>
      )}
    </Screen>
  )
}
