import { useId } from 'react'
import styles from './Choice.module.css'

/** One of a few, side by side. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      <div className={styles.row}>
        {options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              className="visually-hidden"
              name={name}
              checked={option === value}
              onChange={() => {
                onChange(option)
              }}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
