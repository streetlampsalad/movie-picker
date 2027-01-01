import { useEffect, useState } from 'react'
import type { Health } from '../shared/health.ts'

// A placeholder that proves a phone can reach the server (task F4). It has no styling of its own:
// the look comes with the design system (D1, D2).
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
    <main>
      <h1>Movie Picker</h1>
      <p role="status">{MESSAGES[status]}</p>
    </main>
  )
}
