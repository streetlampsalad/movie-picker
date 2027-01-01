import { useEffect, useRef, type ReactNode } from 'react'
import { useBackToClose } from './useBackToClose.ts'

/**
 * A modal on the native <dialog>, which keeps focus inside and the page behind out of reach. The
 * owner renders it while it is open. Back closes it.
 */
export function Dialog({
  labelledBy,
  className,
  onClose,
  children,
}: {
  labelledBy: string
  className?: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => {
      dialog?.close()
    }
  }, [])
  useBackToClose(onClose)
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // The browser may close it without asking, on a second back press.
      onClose={() => {
        if (!ref.current?.open) onClose()
      }}
      // A tap on the dimmed page lands on the dialog itself, not on anything in it.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
