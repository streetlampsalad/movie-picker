import { useId } from 'react'
import styles from './TextField.module.css'

export function TextField({
  label,
  value,
  onChange,
  maxLength,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  maxLength?: number
  type?: 'text' | 'search'
}) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        autoComplete="off"
        enterKeyHint="done"
        onChange={(event) => {
          onChange(event.target.value)
        }}
      />
    </div>
  )
}
