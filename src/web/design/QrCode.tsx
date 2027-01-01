import { encode } from 'uqr'
import styles from './QrCode.module.css'

/** Words a phone's camera can read, drawn here so that nothing leaves the phone. */
export function QrCode({ text, label }: { text: string; label: string }) {
  // The border is the quiet zone a camera needs round the code.
  const { data, size } = encode(text, { border: 2 })
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${String(x)} ${String(y)}h1v1h-1z` : '')))
    .join('')
  return (
    <svg
      className={styles.code}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <path d={path} />
    </svg>
  )
}
