// Everything that reads the time or waits takes a Clock, so tests can move time by hand.
export interface Clock {
  /** UTC milliseconds. */
  now(): number
  /** Runs `fn` after `ms` milliseconds. Returns a function that cancels it. */
  setTimeout(fn: () => void, ms: number): () => void
}

export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout(fn, ms) {
    const timer = globalThis.setTimeout(fn, ms)
    return () => {
      clearTimeout(timer)
    }
  },
}
