// The menu on every screen of a session: starting over, and About.
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import type { View } from '../../shared/view.ts'
import { api, Unreachable } from '../data/api.ts'
import { acceptView } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Panel, PanelRow } from '../design/Panel.tsx'
import { MenuButton } from '../design/TopBar.tsx'
import { AboutPanel } from './AboutPanel.tsx'

export function SessionMenu({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState<'menu' | 'confirm' | 'about' | null>(null)
  const end = useMutation({
    mutationFn: () => api<{ view: View }>('DELETE', `/api/sessions/${sessionId}`),
    // Worth repeating: ending an ended session succeeds.
    retry: (_count, error) => error instanceof Unreachable,
    networkMode: 'always',
    onSuccess: ({ view }) => {
      acceptView(view)
    },
  })
  const close = () => {
    setOpen(null)
  }
  return (
    <>
      <MenuButton
        onClick={() => {
          setOpen('menu')
        }}
      />
      {open === 'menu' && (
        <Panel heading="Menu" onClose={close}>
          <Button
            onClick={() => {
              setOpen('confirm')
            }}
          >
            Start over
          </Button>
          <Button
            onClick={() => {
              setOpen('about')
            }}
          >
            About
          </Button>
          <Button variant="primary" onClick={close}>
            Close
          </Button>
        </Panel>
      )}
      {open === 'confirm' && (
        <Panel heading="Start over?" onClose={close}>
          <p>This ends the session on both phones.</p>
          <PanelRow>
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              disabled={end.isPending}
              onClick={() => {
                end.mutate()
              }}
            >
              Start over
            </Button>
          </PanelRow>
        </Panel>
      )}
      {open === 'about' && <AboutPanel onClose={close} />}
    </>
  )
}
