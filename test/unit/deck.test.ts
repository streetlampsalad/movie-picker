import { describe, expect, test } from 'vitest'
import { composeBatch, meetsFloor, type Candidate } from '../../src/server/deck/compose.ts'
import { seededRandom } from '../../src/server/deck/random.ts'
import type { Listed } from '../../src/server/tmdb/movies.ts'

const NOW = Date.UTC(2027, 0, 1)

/** Candidates numbered from `from`, each scoring the same for both people. */
const group = (from: number, count: number, a: number, b: number): Candidate[] =>
  Array.from({ length: count }, (_, i) => ({ id: from + i, scores: [a, b] }))

const kinds = (ids: number[]) => ({
  both: ids.filter((id) => id < 200).length,
  a: ids.filter((id) => id >= 200 && id < 300).length,
  b: ids.filter((id) => id >= 300).length,
})

const pool = [...group(100, 30, 1, 1), ...group(200, 30, 1, 0), ...group(300, 30, 0, 1)]

describe('deck', () => {
  test('deck: Different picks', () => {
    const splits = [1, 2, 3, 4, 5, 6].map((seed) =>
      kinds(composeBatch(pool, [], 10, seededRandom(seed, 1))),
    )
    for (const split of splits) {
      expect(split.both).toBe(5)
      expect([split.a, split.b].sort()).toEqual([2, 3])
    }
    // Who goes first is chance.
    expect(new Set(splits.map((s) => s.a)).size).toBe(2)
  })

  test('deck: Nothing in common', () => {
    const apart = pool.filter((c) => c.id >= 200)
    expect(kinds(composeBatch(apart, [], 10, seededRandom(1, 1)))).toEqual({ both: 0, a: 5, b: 5 })
  })

  test('deck: One person runs out', () => {
    const few = [...group(100, 30, 1, 1), ...group(200, 30, 1, 0), ...group(300, 1, 0, 1)]
    expect(kinds(composeBatch(few, [], 10, seededRandom(1, 1)))).toEqual({ both: 5, a: 4, b: 1 })
    const alone = [...group(100, 30, 1, 1), ...group(200, 2, 1, 0)]
    expect(kinds(composeBatch(alone, [], 10, seededRandom(1, 1)))).toEqual({ both: 8, a: 2, b: 0 })
  })

  test('puts the better matches first in line', () => {
    const mixed = [...group(100, 5, 3, 3), ...group(150, 20, 1, 3)]
    const ids = composeBatch(mixed, [], 10, seededRandom(1, 1))
    for (const id of [100, 101, 102, 103, 104]) expect(ids).toContain(id)
  })

  test('deck: Two sessions with the same picks', () => {
    const batch = (seed: number, number = 1) =>
      composeBatch(pool, [], 10, seededRandom(seed, number))
    expect(batch(1)).toEqual(batch(1))
    expect(batch(1)).not.toEqual(batch(2))
    expect(batch(1)).not.toEqual(batch(1, 2))
  })

  const good: Listed = {
    id: 1,
    title: 'Fine',
    overview: 'A story.',
    genreIds: [18],
    releaseDate: '2026-10-03',
    voteAverage: 6,
    voteCount: 200,
    posterPath: '/a.jpg',
    adult: false,
  }

  test('deck: Too new or too little known', () => {
    expect(meetsFloor(good, NOW)).toBe(true)
    expect(meetsFloor({ ...good, releaseDate: '2026-10-04' }, NOW)).toBe(false)
    expect(meetsFloor({ ...good, voteCount: 199 }, NOW)).toBe(false)
  })

  test('deck: Floor covers score, poster, description and adult titles', () => {
    expect(meetsFloor({ ...good, voteAverage: 5.9 }, NOW)).toBe(false)
    const bare = { ...good }
    delete bare.posterPath
    expect(meetsFloor(bare, NOW)).toBe(false)
    expect(meetsFloor({ ...good, overview: '' }, NOW)).toBe(false)
    expect(meetsFloor({ ...good, releaseDate: '' }, NOW)).toBe(false)
    expect(meetsFloor({ ...good, adult: true }, NOW)).toBe(false)
  })
})
