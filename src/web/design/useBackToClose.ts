// Opening a sheet or dialog adds one history entry, and back removes it, so that back closes the
// dialog and does not leave the app.
import { useEffect, useRef } from 'react'

let open = 0
let closing: number | undefined

const ours = () => (history.state as { dialog?: boolean } | null)?.dialog === true

export function useBackToClose(onClose: () => void): void {
  const latest = useRef(onClose)
  useEffect(() => {
    latest.current = onClose
  })
  useEffect(() => {
    open += 1
    // One entry is enough when one dialog takes another's place.
    if (!ours()) history.pushState({ dialog: true }, '')
    const back = () => {
      latest.current()
    }
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('popstate', back)
      open -= 1
      // After this round of rendering, in case another dialog has just opened. Two dialogs that close
      // at once share one entry, so only one step back: a second would leave the app.
      window.clearTimeout(closing)
      closing = window.setTimeout(() => {
        if (open === 0 && ours()) history.back()
      }, 0)
    }
  }, [])
}
