import { useId, type ReactNode } from 'react'
import { Dialog } from './Dialog.tsx'
import styles from './Panel.module.css'

/** A small dialog in the middle of the screen: a heading, some words and what can be done. */
export function Panel({
  heading,
  onClose,
  children,
}: {
  heading: string
  onClose: () => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <Dialog labelledBy={id} className={styles.panel} onClose={onClose}>
      <div className={styles.body}>
        <h2 id={id}>{heading}</h2>
        {children}
      </div>
    </Dialog>
  )
}

/** Buttons side by side at the foot of a panel. */
export function PanelRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>
}
