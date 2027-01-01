import { Button } from './Button.tsx'
import styles from './Notice.module.css'

/** A short message about the app itself, floating over the top of the screen. */
export function Notice({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div className={styles.notice} role="status">
      <span>{message}</span>
      {onDismiss && <Button onClick={onDismiss}>OK</Button>}
    </div>
  )
}

/** Keeps several notices from covering each other. */
export function Notices({ children }: { children: React.ReactNode }) {
  return <div className={styles.stack}>{children}</div>
}
