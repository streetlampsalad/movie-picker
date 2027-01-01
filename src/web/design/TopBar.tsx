import { Icon } from './Icon.tsx'
import styles from './TopBar.module.css'

/** The button that opens a session's menu, kept small and out of the way. */
export function MenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.menu} aria-label="Menu" onClick={onClick}>
      <Icon name="menu" />
    </button>
  )
}

export function TopBar({ children }: { children: React.ReactNode }) {
  return <div className={styles.bar}>{children}</div>
}
