import type { CSSProperties } from 'react'
import styles from './Popcorn.module.css'

/** Kernels heaped at the mouth of the bucket: how far each sits from its middle. */
const HEAP: [number, number][] = [
  [-52, -16],
  [-30, -26],
  [-7, -20],
  [15, -28],
  [33, -15],
]

/** Kernels in the air: how far each flies sideways and up, how far it turns, and when it set off. */
const FLYING = [
  { across: -96, up: -74, turn: -280, start: 0 },
  { across: 70, up: -96, turn: 220, start: -0.23 },
  { across: -40, up: -106, turn: -180, start: -0.46 },
  { across: 102, up: -70, turn: 300, start: -0.69 },
  { across: 24, up: -90, turn: 200, start: -0.92 },
  { across: -74, up: -100, turn: -240, start: -1.15 },
  { across: 46, up: -64, turn: 160, start: -1.38 },
]

function Kernel({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span className={`${styles.kernel} ${className ?? ''}`} style={style}>
      <i />
      <i />
      <i />
    </span>
  )
}

/**
 * Popcorn popping out of a bucket, for a wait. Only `transform` and `opacity` move, so it stays
 * smooth while the phone is busy with posters (docs/research/loading-animation.md). It is decoration:
 * put words beside it that say what is being waited for.
 */
export function Popcorn() {
  return (
    <div className={styles.popcorn} data-testid="popcorn" aria-hidden="true">
      <div className={styles.origin}>
        {HEAP.map(([left, top]) => (
          <Kernel key={left} style={{ left, top: top + 6 }} />
        ))}
        {FLYING.map(({ across, up, turn, start }) => (
          <span
            key={start}
            className={styles.fly}
            style={
              {
                '--across': `${String(across)}px`,
                '--up': `${String(up)}px`,
                '--turn': `${String(turn)}deg`,
                '--start': `${String(start)}s`,
              } as CSSProperties
            }
          >
            <span className={styles.rise}>
              <Kernel className={styles.spin} />
            </span>
          </span>
        ))}
        <span className={styles.bucket}>
          <span className={styles.body} />
          <span className={styles.rim} />
          <span className={styles.badge} />
        </span>
      </div>
    </div>
  )
}
