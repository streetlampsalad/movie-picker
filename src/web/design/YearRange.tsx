import { useId } from 'react'
import { OLDEST_YEAR, type Years } from '../../shared/view.ts'
import styles from './YearRange.module.css'

const ENDS = [
  ['from', 'From'],
  ['to', 'To'],
] as const

/** Two lists, for the first and last year wanted. */
export function YearRange({
  label,
  value,
  latest,
  onChange,
}: {
  label: string
  value: Years
  /** The newest year offered. */
  latest: number
  onChange: (end: keyof Years, year: number | null) => void
}) {
  const id = useId()
  // Newest first, as most choices are recent.
  const years = Array.from({ length: latest - OLDEST_YEAR + 1 }, (_, n) => latest - n)
  return (
    <div role="group" aria-label={label} className={styles.range}>
      {ENDS.map(([end, name]) => (
        <div key={end} className={styles.end}>
          <label htmlFor={`${id}-${end}`}>{name}</label>
          <select
            id={`${id}-${end}`}
            value={value[end] ?? ''}
            onChange={(event) => {
              const chosen = event.target.value
              onChange(end, chosen ? Number(chosen) : null)
            }}
          >
            <option value="">Any</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  )
}
