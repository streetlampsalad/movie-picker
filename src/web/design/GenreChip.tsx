import type { ReactNode } from 'react'
import styles from './GenreChip.module.css'
import { Icon } from './Icon.tsx'

/** A genre or theme that can be picked. The tick shows it without relying on colour. */
export function GenreChip({
  name,
  selected,
  onToggle,
}: {
  name: string
  selected: boolean
  onToggle: () => void
}) {
  return (
    <button type="button" className={styles.chip} aria-pressed={selected} onClick={onToggle}>
      {selected && <Icon name="check" />}
      {name}
    </button>
  )
}

export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={styles.group}>
      {children}
    </div>
  )
}
