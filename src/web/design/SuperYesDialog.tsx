import { useId } from 'react'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'
import styles from './SuperYesDialog.module.css'

export function SuperYesDialog({
  title,
  partner,
  onConfirm,
  onCancel,
}: {
  title: string
  partner: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const heading = useId()
  return (
    <Dialog labelledBy={heading} className={styles.dialog} onClose={onCancel}>
      <div className={styles.body}>
        <p className={styles.star}>
          <Icon name="star" />
        </p>
        <h2 id={heading}>Use your one Super Yes on “{title}”?</h2>
        <p>It goes on the final list even if {partner} says no.</p>
        <div className={styles.row}>
          <Button onClick={onCancel}>Cancel</Button>
          <Button variant="primary" onClick={onConfirm}>
            Super Yes
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
