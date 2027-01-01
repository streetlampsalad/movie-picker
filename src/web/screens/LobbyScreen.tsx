import type { SessionView } from '../../shared/view.ts'
import { send, useConfig } from '../data/client.ts'
import { Button } from '../design/Button.tsx'
import { Choice } from '../design/Choice.tsx'
import { Page } from '../design/Page.tsx'
import { QrCode } from '../design/QrCode.tsx'
import { Screen } from '../design/Screen.tsx'
import { TopBar } from '../design/TopBar.tsx'
import { SessionMenu } from './SessionMenu.tsx'
import styles from './screens.module.css'

export function LobbyScreen({ session }: { session: SessionView }) {
  const config = useConfig()
  const address = config && (config.publicUrl ?? window.location.origin)
  const { partner } = session
  return (
    <Screen>
      <Page
        heading="Who’s in"
        top={
          <TopBar>
            <SessionMenu sessionId={session.id} />
          </TopBar>
        }
        footer={
          <Button
            variant="primary"
            disabled={!partner}
            onClick={() => {
              send({ type: 'start' })
            }}
          >
            Start
          </Button>
        }
      >
        <ul className={styles.people}>
          <li>{session.me.name} (you)</li>
          <li>{partner ? partner.name : 'Waiting for the second person…'}</li>
        </ul>
        {!partner && address && (
          <>
            <QrCode text={address} label="QR code for the app’s address" />
            <p className={styles.address}>{address}</p>
            <p>Scan it with the other phone’s camera, or type it in.</p>
          </>
        )}
        <Choice
          label="Movies in a batch"
          options={[10, 20] as const}
          value={session.batchSize}
          onChange={(size) => {
            send({ type: 'setBatchSize', size })
          }}
        />
      </Page>
    </Screen>
  )
}
