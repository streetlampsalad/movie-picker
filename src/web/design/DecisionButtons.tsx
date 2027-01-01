import { useId } from 'react'
import styles from './DecisionButtons.module.css'
import { Icon } from './Icon.tsx'

/** No, Super Yes and Yes. Super Yes is smaller, round and spaced from both. */
export function DecisionButtons({
  onAnswer,
  onSuper,
  superUsedOn,
}: {
  onAnswer: (answer: 'yes' | 'no') => void
  /** Leave out to offer Yes and No only. */
  onSuper?: () => void
  /** Title of the movie the one Super Yes went to. */
  superUsedOn?: string
}) {
  const caption = useId()
  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={`${styles.act} ${styles.no}`}
        onClick={() => {
          onAnswer('no')
        }}
      >
        <Icon name="no" />
        <span>No</span>
      </button>
      {onSuper && (
        <div className={styles.superWrap}>
          <button
            type="button"
            className={`${styles.act} ${styles.super}`}
            aria-label="Super Yes"
            aria-describedby={superUsedOn ? caption : undefined}
            disabled={superUsedOn !== undefined}
            onClick={onSuper}
          >
            <Icon name="star" />
          </button>
          <p id={caption} className={styles.caption}>
            {superUsedOn ? `Used on ${superUsedOn}` : 'Super Yes'}
          </p>
        </div>
      )}
      <button
        type="button"
        className={`${styles.act} ${styles.yes}`}
        onClick={() => {
          onAnswer('yes')
        }}
      >
        <Icon name="yes" />
        <span>Yes</span>
      </button>
    </div>
  )
}
