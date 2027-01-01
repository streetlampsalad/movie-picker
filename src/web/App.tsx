import { useEffect, useState } from 'react'
import type { Health } from '../shared/health.ts'
import styles from './App.module.css'
import { Screen } from './design/Screen.tsx'

// A placeholder that proves a phone can reach the server (task F4). The real screens replace it.
const MESSAGES = {
  checking: 'Checking the connection…',
  ok: 'This phone can reach the app.',
  failed: 'The page loaded, but the server did not answer. Reload to try again.',
}

export function App() {
  const [status, setStatus] = useState<keyof typeof MESSAGES>('checking')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then(async (response) => {
        const health = (await response.json()) as Health
        setStatus(health.status === 'ok' ? 'ok' : 'failed')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('failed')
      })
    return () => {
      controller.abort()
    }
  }, [])

  return (
    <Screen>
      <div className={styles.welcome}>
        <h1>Movie Picker</h1>
        <p role="status">{MESSAGES[status]}</p>
      </div>
    </Screen>
  )
}
