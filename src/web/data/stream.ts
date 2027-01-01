// Keeps the view stream open (docs/technical-spec.md#keeping-the-phones-in-step). It reopens it
// itself, rather than wait for the browser's slower retry.
import { useEffect, useState } from 'react'
import type { View } from '../../shared/view.ts'
import { acceptView } from './client.ts'

/** The server pings every 10 seconds, so this long without a word means the line is dead. */
const SILENCE_MS = 25_000
const REOPEN_MS = 1000

/** True unless the stream is known to be down. */
export function useViewStream(): boolean {
  const [connected, setConnected] = useState(true)

  useEffect(() => {
    let source: EventSource | undefined
    let silence: number | undefined
    let reopen: number | undefined

    const close = () => {
      source?.close()
      window.clearTimeout(silence)
      window.clearTimeout(reopen)
    }
    const heard = () => {
      setConnected(true)
      window.clearTimeout(silence)
      silence = window.setTimeout(() => {
        setConnected(false)
        open()
      }, SILENCE_MS)
    }
    const open = () => {
      close()
      source = new EventSource('/api/events')
      source.addEventListener('view', (event: MessageEvent<string>) => {
        heard()
        acceptView(JSON.parse(event.data) as View)
      })
      source.addEventListener('ping', heard)
      source.onerror = () => {
        close()
        setConnected(false)
        reopen = window.setTimeout(open, REOPEN_MS)
      }
    }
    const shown = () => {
      if (document.visibilityState === 'visible') open()
    }
    const offline = () => {
      close()
      setConnected(false)
    }

    open()
    document.addEventListener('visibilitychange', shown)
    window.addEventListener('online', open)
    window.addEventListener('offline', offline)
    return () => {
      close()
      document.removeEventListener('visibilitychange', shown)
      window.removeEventListener('online', open)
      window.removeEventListener('offline', offline)
    }
  }, [])

  return connected
}
