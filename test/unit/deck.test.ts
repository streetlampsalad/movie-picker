import { describe, expect, test } from 'vitest'
import { createDeck } from '../../src/server/deck/builder.ts'
import { composeBatch, meetsFloor, type Candidate } from '../../src/server/deck/compose.ts'
import { seededRandom } from '../../src/server/deck/random.ts'
import { GENRES } from '../../src/shared/catalogue.ts'
import type { Listed } from '../../src/server/tmdb/movies.ts'
import { memoryMovies } from '../support/memory-movies.ts'
import type { FakeMovie } from '../support/movies.ts'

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
    for (let seed = 1; seed <= 6; seed++) {
      const ten = kinds(composeBatch(pool, [], 10, seededRandom(seed, 1)))
      expect(ten).toEqual({ both: 2, a: 4, b: 4 })
      const twenty = kinds(composeBatch(pool, [], 20, seededRandom(seed, 1)))
      expect(twenty).toEqual({ both: 4, a: 8, b: 8 })
    }
  })

  test('deck: Added movies use your own share', () => {
    const wanted = (count: number, by: (0 | 1)[]) =>
      Array.from({ length: count }, (_, i) => ({ id: 1 + i, by }))
    const split = (want: ReturnType<typeof wanted>) =>
      kinds(composeBatch(pool, want, 10, seededRandom(1, 1)).filter((id) => id >= 100))
    expect(split(wanted(4, [0]))).toEqual({ both: 2, a: 0, b: 4 })
    expect(split(wanted(5, [1]))).toEqual({ both: 2, a: 3, b: 0 })
    // One that both added takes a place for both, not one of either person's.
    expect(split(wanted(2, [0, 1]))).toEqual({ both: 0, a: 4, b: 4 })
  })

  test('deck: Nothing in common', () => {
    const apart = pool.filter((c) => c.id >= 200)
    expect(kinds(composeBatch(apart, [], 10, seededRandom(1, 1)))).toEqual({ both: 0, a: 5, b: 5 })
  })

  test("deck: One person's movies run out", () => {
    const few = [...group(100, 30, 1, 1), ...group(200, 30, 1, 0), ...group(300, 1, 0, 1)]
    expect(kinds(composeBatch(few, [], 10, seededRandom(1, 1)))).toEqual({ both: 5, a: 4, b: 1 })
    // Everything Sam picked, Alex picked too: Sam's places go to movies that match both.
    const none = [...group(100, 30, 1, 1), ...group(200, 30, 1, 0)]
    expect(kinds(composeBatch(none, [], 10, seededRandom(1, 1)))).toEqual({ both: 6, a: 4, b: 0 })
    const scarce = [...group(100, 1, 1, 1), ...group(200, 30, 1, 0), ...group(300, 1, 0, 1)]
    expect(kinds(composeBatch(scarce, [], 10, seededRandom(1, 1)))).toEqual({ both: 1, a: 8, b: 1 })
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

const made = (id: number, over: Partial<FakeMovie> = {}): FakeMovie => ({
  id,
  title: `Movie ${String(id)}`,
  overview: 'A story.',
  genre_ids: [18],
  keyword_ids: [],
  release_date: '2015-06-01',
  vote_average: 7,
  vote_count: 1000,
  popularity: 1,
  runtime: 100,
  certification: '',
  poster_path: `/poster-${String(id)}.jpg`,
  adult: false,
  ...over,
})
const many = (from: number, count: number, over: Partial<FakeMovie>) =>
  Array.from({ length: count }, (_, i) => made(from + i, over))

const COMEDY = 35
const THRILLER = 53
const HEIST = 10051

/** Comedies, thrillers, heist films and dramas, with one movie of each for tests to add. */
const SHELF = [
  ...many(100, 20, { genre_ids: [COMEDY] }),
  ...many(200, 20, { genre_ids: [THRILLER] }),
  ...many(300, 4, { genre_ids: [99], keyword_ids: [HEIST] }),
  ...many(400, 4, { genre_ids: [37] }),
  ...many(500, 10, { genre_ids: [COMEDY] }),
]
const HEIST_THRILLER = 900
const ROMANCE = 10749
const ACTION = 28
const RECOMMENDED = 400
const shelf = [...SHELF, made(HEIST_THRILLER, { genre_ids: [THRILLER], keyword_ids: [HEIST] })]

type Tag = 'want' | 'like'
const taste = (genres: number[] = [], ...added: [number, Tag][]) => ({
  genres,
  themes: [],
  added: added.map(([movieId, tag]) => ({ movieId, tag })),
})

async function deal(
  a: ReturnType<typeof taste>,
  b: ReturnType<typeof taste>,
  {
    movies = shelf,
    shown = new Set<number>(),
    size = 10,
    seed = 1,
    recommended = [RECOMMENDED],
    years = { from: null as number | null, to: null as number | null },
  } = {},
) {
  const deck = createDeck(memoryMovies(movies, { [HEIST_THRILLER]: recommended }))
  const batch = await deck.build({
    people: [a, b],
    size,
    years,
    shown,
    seed,
    batchNumber: shown.size ? 2 : 1,
    now: NOW,
    signal: new AbortController().signal,
  })
  return batch.map((card) => card.movieId)
}

describe('deck picks', () => {
  test('deck: Two genres from one person', async () => {
    const romcoms = many(600, 8, { genre_ids: [ROMANCE, COMEDY] })
    const movies = [
      ...many(100, 40, { genre_ids: [COMEDY] }),
      ...many(200, 40, { genre_ids: [THRILLER] }),
      ...many(700, 10, { genre_ids: [ROMANCE] }),
      ...romcoms,
    ]
    for (let seed = 1; seed <= 4; seed++) {
      const ids = await deal(taste([THRILLER]), taste([ROMANCE, COMEDY]), { movies, seed })
      // Nothing is a thriller and Sam's too, so each person has half.
      const sams = ids.filter((id) => id < 200 || id >= 300)
      expect(sams).toHaveLength(5)
      expect(sams.filter((id) => id >= 600 && id < 700)).toEqual(sams)
    }
  })

  test('still fills a batch when a person picks every genre', async () => {
    const all = GENRES.map((g) => g.id)
    const ids = await deal(taste(all), taste([COMEDY, ACTION]))
    expect(ids).toHaveLength(10)
  })
})

describe('deck years', () => {
  // TMDB lists a movie by its Australian release, which may be long after its first.
  test('year-range: keeps a recommended movie that reached Australia after the years asked for', async () => {
    const movies = shelf.map((m) =>
      m.id === RECOMMENDED
        ? { ...m, release_date: '2005-06-01', au_release_date: '2021-06-01' }
        : m,
    )
    const ids = await deal(taste([], [HEIST_THRILLER, 'like']), taste([COMEDY]), {
      movies,
      size: 20,
      years: { from: 2000, to: 2016 },
    })
    expect(ids).toContain(RECOMMENDED)
  })

  test('year-range: reads on when recommendations turn out to be too new', async () => {
    const newer = many(800, 10, { genre_ids: [37], release_date: '2015-06-01' })
    const movies = [
      ...many(100, 60, { genre_ids: [COMEDY], release_date: '2005-06-01' }),
      ...newer,
      made(HEIST_THRILLER, { genre_ids: [THRILLER] }),
    ]
    // The two most popular pages have been seen, so a sample of pages can find nothing new.
    const shown = new Set(Array.from({ length: 40 }, (_, i) => 100 + i))
    for (let seed = 1; seed <= 8; seed++) {
      const ids = await deal(taste([], [HEIST_THRILLER, 'like']), taste([COMEDY]), {
        movies,
        shown,
        seed,
        recommended: newer.map((m) => m.id),
        years: { from: null, to: 2010 },
      })
      expect(ids).toHaveLength(10)
      expect(ids.filter((id) => id >= 800)).toEqual([])
    }
  })
})

describe('movie-search', () => {
  test('movie-search: Picking by movie alone', async () => {
    const ids = await deal(taste([], [HEIST_THRILLER, 'like']), taste([COMEDY]), { size: 20 })
    // Its genre, its theme and what TMDB recommends from it.
    expect(ids.some((id) => id >= 200 && id < 300)).toBe(true)
    expect(ids.some((id) => id >= 300 && id < 400)).toBe(true)
    expect(ids).toContain(RECOMMENDED)
  })

  test('movie-search: Both add the same movie', async () => {
    const ids = await deal(taste([COMEDY], [200, 'want']), taste([COMEDY], [200, 'want']))
    expect(ids.filter((id) => id === 200)).toHaveLength(1)
    expect(ids).toHaveLength(10)
  })

  test('movie-search: Five each', async () => {
    const wants = (from: number) => [0, 1, 2, 3, 4].map((i): [number, Tag] => [from + i, 'want'])
    const a = taste([COMEDY], ...wants(200))
    const b = taste([COMEDY], ...wants(300).slice(0, 4), [400, 'want'])
    const wanted = [...a.added, ...b.added].map((m) => m.movieId)
    const first = await deal(a, b)
    expect([...first].sort()).toEqual([...wanted].sort())
    const second = await deal(a, b, { shown: new Set(first) })
    expect(second).toHaveLength(10)
    expect(second.filter((id) => wanted.includes(id))).toEqual([])
  })

  test('movie-search: Little known movie', async () => {
    const odd = made(901, { vote_count: 50, poster_path: null, genre_ids: [99] })
    const ids = await deal(taste([COMEDY], [901, 'want']), taste([THRILLER]), {
      movies: [...shelf, odd],
    })
    expect(ids).toContain(901)
  })

  test('movie-search: Only used as an example', async () => {
    for (let round = 0; round < 3; round++) {
      const ids = await deal(taste([THRILLER], [200, 'like']), taste([THRILLER]), { size: 20 })
      expect(ids).not.toContain(200)
      expect(ids).toHaveLength(20)
    }
  })

  test('movie-search: The other person wants it', async () => {
    const ids = await deal(taste([COMEDY], [200, 'like']), taste([COMEDY], [200, 'want']))
    expect(ids).toContain(200)
  })

  test('movie-search: Want to watch at random positions', async () => {
    const places = new Set<number>()
    for (let seed = 1; seed <= 8; seed++) {
      const ids = await deal(taste([COMEDY], [200, 'want']), taste([COMEDY]), { seed })
      places.add(ids.indexOf(200))
    }
    expect(places.size).toBeGreaterThan(2)
  })

  test('never adds an adult title, however it was asked for', async () => {
    const adult = made(902, { adult: true })
    const ids = await deal(taste([COMEDY], [902, 'want']), taste([COMEDY]), {
      movies: [...shelf, adult],
    })
    expect(ids).not.toContain(902)
  })
})
