// Finds candidates for two people's picks and builds a batch. It reaches TMDB only through the
// gateway, and fails rather than return less than there is.
import type { Card } from '../../shared/card.ts'
import type { Detail, Listed, Movies, Page } from '../tmdb/movies.ts'
import {
  composeBatch,
  meetsFloor,
  MIN_SCORE,
  MIN_VOTES,
  releaseCutoff,
  type Candidate,
} from './compose.ts'
import { seededRandom, type Random } from './random.ts'

export interface Taste {
  genres: number[]
  /** TMDB keyword ids. */
  themes: number[]
}

export interface Request {
  people: [Taste, Taste]
  size: number
  /** Movies already shown in the session. */
  shown: ReadonlySet<number>
  seed: number
  batchNumber: number
  now: number
  signal: AbortSignal
}

export type BatchCard = Omit<Card, 'addedByMe'>

type Person = 0 | 1
const PEOPLE = [0, 1] as const
/** Pages are picked from among the first this many. */
const PICK_FROM = 10
const PICKED = 2
const PAIRS_AT_ONCE = 4

interface Query {
  params: Record<string, string>
  /** Whose themes every result matches. */
  themeOf: Person[]
  totalPages: number
  read: Set<number>
}

const query = (params: Record<string, string>, themeOf: Person[] = []): Query => ({
  params,
  themeOf,
  totalPages: 0,
  read: new Set(),
})

const any = (ids: number[]) => ids.join('|')
const both = (a: number, b: number) => [...new Set([a, b])].join(',')

/** The queries that ask for any of each person's picks, and any of one's with any of the other's. */
function broadQueries(people: [Taste, Taste]): Query[] {
  return PEOPLE.flatMap((person) => {
    const { genres, themes } = people[person]
    const other: Person = person === 0 ? 1 : 0
    const theirs = people[other].themes
    return [
      ...(genres.length ? [query({ with_genres: any(genres) })] : []),
      ...(themes.length ? [query({ with_keywords: any(themes) }, [person])] : []),
      ...(genres.length && theirs.length
        ? [query({ with_genres: any(genres), with_keywords: any(theirs) }, [other])]
        : []),
    ]
  })
}

/** One query for each pair of one person's pick with the other's. */
function pairQueries([a, b]: [Taste, Taste]): Query[] {
  return [
    ...a.genres.flatMap((x) => b.genres.map((y) => query({ with_genres: both(x, y) }))),
    ...a.themes.flatMap((x) => b.themes.map((y) => query({ with_keywords: both(x, y) }, [0, 1]))),
  ]
}

export function createDeck(movies: Movies) {
  async function build(request: Request): Promise<BatchCard[]> {
    const { people, size, shown, now, signal } = request
    const random: Random = seededRandom(request.seed, request.batchNumber)
    const found = new Map<number, { movie: Listed; themes: Set<Person> }>()

    const base = {
      include_adult: 'false',
      sort_by: 'popularity.desc',
      'vote_count.gte': String(MIN_VOTES),
      'vote_average.gte': String(MIN_SCORE),
      'primary_release_date.lte': releaseCutoff(now),
    }

    const keep = (q: Query, page: Page) => {
      for (const movie of page.movies) {
        if (shown.has(movie.id) || !meetsFloor(movie, now)) continue
        const entry = found.get(movie.id) ?? { movie, themes: new Set<Person>() }
        for (const person of q.themeOf) entry.themes.add(person)
        found.set(movie.id, entry)
      }
    }

    /** Page 1 gives the page count. Then two of the first ten are picked at random. */
    async function sample(queries: Query[]) {
      const firsts = await Promise.all(
        queries.map((q) => movies.discover({ ...base, ...q.params }, 1, signal)),
      )
      // Pages are chosen in query order, so that a seed gives the same batch every time.
      const picks = queries.map((q, i) => {
        q.totalPages = firsts[i]?.totalPages ?? 0
        const first = Math.min(PICK_FROM, q.totalPages)
        const pages = random.shuffle(Array.from({ length: first }, (_, n) => n + 1))
        return pages.slice(0, PICKED)
      })
      const pages = await Promise.all(
        queries.map((q, i) =>
          Promise.all(
            (picks[i] ?? []).map((n) => movies.discover({ ...base, ...q.params }, n, signal)),
          ),
        ),
      )
      queries.forEach((q, i) => {
        for (const n of picks[i] ?? []) q.read.add(n)
        for (const page of pages[i] ?? []) keep(q, page)
      })
    }

    const score = (entry: { movie: Listed; themes: Set<Person> }, person: Person) => {
      const genre = entry.movie.genreIds.some((id) => people[person].genres.includes(id))
      return (genre ? 1 : 0) + (entry.themes.has(person) ? 2 : 0)
    }
    const candidates = (): Candidate[] =>
      [...found.values()].map((entry) => ({
        id: entry.movie.id,
        scores: [score(entry, 0), score(entry, 1)],
      }))
    const matching = () => candidates().filter((c) => c.scores[0] > 0 || c.scores[1] > 0)
    const sharedCount = () => candidates().filter((c) => c.scores[0] > 0 && c.scores[1] > 0).length

    const queries = broadQueries(people)
    await sample(queries)

    const pairs = random.shuffle(pairQueries(people))
    const enoughShared = 3 * Math.floor(size / 2)
    for (let i = 0; i < pairs.length && sharedCount() < enoughShared; i += PAIRS_AT_ONCE) {
      const group = pairs.slice(i, i + PAIRS_AT_ONCE)
      await sample(group)
      queries.push(...group)
    }

    // Too few to fill a batch: read on until there are enough or nothing is left.
    const unread = (q: Query) => {
      for (let n = 1; n <= q.totalPages; n++) if (!q.read.has(n)) return n
      return undefined
    }
    while (matching().length < size) {
      const next = queries.flatMap((q) => {
        const n = unread(q)
        return n === undefined ? [] : [{ q, n }]
      })
      if (next.length === 0) break
      const pages = await Promise.all(
        next.map(({ q, n }) => movies.discover({ ...base, ...q.params }, n, signal)),
      )
      next.forEach(({ q, n }, i) => {
        q.read.add(n)
        const page = pages[i]
        if (page) keep(q, page)
      })
    }

    return withDetails(matching(), size, random, signal)
  }

  /** Runtime and rating need each movie's own page. One TMDB no longer has is replaced. */
  async function withDetails(
    candidates: Candidate[],
    size: number,
    random: Random,
    signal: AbortSignal,
  ): Promise<BatchCard[]> {
    const gone = new Set<number>()
    const details = new Map<number, Detail>()
    for (;;) {
      const ids = composeBatch(
        candidates.filter((c) => !gone.has(c.id)),
        [],
        size,
        random,
      )
      const missing = ids.filter((id) => !details.has(id))
      const fetched = await Promise.all(missing.map((id) => movies.detail(id, signal)))
      missing.forEach((id, i) => {
        const detail = fetched[i]
        if (detail) details.set(id, detail)
        else gone.add(id)
      })
      if (ids.every((id) => details.has(id))) return ids.map((id) => card(details.get(id)!))
    }
  }

  return { build }
}

export type Deck = ReturnType<typeof createDeck>

function card(movie: Detail): BatchCard {
  const year = Number(movie.releaseDate.slice(0, 4))
  return {
    movieId: movie.id,
    title: movie.title,
    ...(year && { year }),
    ...(movie.runtime && { runtime: movie.runtime }),
    ...(movie.certification && { rating: movie.certification }),
    genres: movie.genres,
    ...(movie.voteAverage && { score: Math.round(movie.voteAverage * 10) / 10 }),
    overview: movie.overview,
    ...(movie.posterPath && { posterPath: movie.posterPath }),
  }
}
