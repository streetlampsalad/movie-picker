// All of a batch's chance comes from one seeded generator, so a test can repeat it exactly.

export interface Random {
  /** From 0 up to, but not including, 1. */
  next(): number
  /** A new list in random order. */
  shuffle<T>(items: readonly T[]): T[]
}

/** The same session and batch number always give the same sequence (mulberry32). */
export function seededRandom(seed: number, batch: number): Random {
  let state = (seed ^ Math.imul(batch, 0x9e3779b1)) | 0
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    shuffle(items) {
      const result = [...items]
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[result[i], result[j]] = [result[j]!, result[i]!]
      }
      return result
    },
  }
}
