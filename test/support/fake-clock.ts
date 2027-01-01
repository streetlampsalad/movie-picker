import type { Clock } from '../../src/server/clock.ts'

export interface FakeClock extends Clock {
  /** Moves time forward, running each timer that falls due, in order. */
  advance(ms: number): void
}

export function createFakeClock(start = Date.UTC(2027, 0, 1)): FakeClock {
  let now = start
  let timers: { at: number; fn: () => void }[] = []

  return {
    now: () => now,
    setTimeout(fn, ms) {
      const timer = { at: now + Math.max(ms, 0), fn }
      timers.push(timer)
      return () => {
        timers = timers.filter((t) => t !== timer)
      }
    },
    advance(ms) {
      const end = now + ms
      for (;;) {
        const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0]
        if (!due) break
        timers = timers.filter((t) => t !== due)
        now = due.at
        due.fn()
      }
      now = end
    },
  }
}
