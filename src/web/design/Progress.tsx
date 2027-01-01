import { Icon } from './Icon.tsx'
import styles from './Progress.module.css'

/** Where the person is in the batch, and undo. */
export function Progress({
  answered,
  total,
  onUndo,
}: {
  answered: number
  total: number
  onUndo: () => void
}) {
  return (
    <div className={styles.bar}>
      <p className={styles.count}>
        {Math.min(answered + 1, total)} of {total}
      </p>
      <span className={styles.track} aria-hidden="true">
        <span style={{ width: `${String((answered / total) * 100)}%` }} />
      </span>
      <button type="button" className={styles.undo} onClick={onUndo} disabled={answered === 0}>
        <Icon name="undo" />
        Undo
      </button>
    </div>
  )
}
