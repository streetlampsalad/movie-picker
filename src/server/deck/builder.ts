// Finds candidates for two people's picks and builds a batch. It reaches TMDB only through the
// gateway, and fails rather than return less than there is.
import type { Card } from '../../shared/card.ts'
import { THEMES } from '../../shared/catalogue.ts'
import { inDecades, type Decade } from '../../shared/decades.ts'
import type { Tag } from '../../shared/view.ts'
import type { Detail, Listed, Movies, Page } from '../tmdb/movies.ts'
import {
  composeBatch,
  meetsFloor,
  MIN_SCORE,
  MIN_VOTES,
  releaseWindows,
  type Candidate,
  type Wanted,
} from './compose.ts'
import { seededRandom, type Random } from './random.ts'

export interface Taste {
  genres: number[]
  /** TMDB keyword ids. */
  themes: number[]
  /** Movies they named while picking. */
  added?: { movieId: number; tag: Tag }[]
}

export interface Request {
  people: [Taste, Taste]
  size: number
  /** The decades asked for. Any year if left out, or if none. */
  decades?: Decade[]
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
/** A movie with two of a person's genres matches better than one with one. More adds nothing. */
const GENRES_THAT_COUNT = 2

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

const THEME_IDS: readonly number[] = THEMES.map((theme) => theme.id)
const union = (a: number[], b: number[]) => [...new Set([...a, ...b])]

/** A person's picks, widened by what the movies they added have in common. */
function profile(picked: Taste, examples: Detail[]): Taste {
  const counts = new Map<number, number>()
  for (const movie of examples) {
    for (const id of movie.genreIds) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  // The two most common genres. Sorting keeps the order they were first seen among equals.
  const common = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2)
  const themes = examples.flatMap((m) => m.keywordIds.filter((id) => THEME_IDS.includes(id)))
  return {
    genres: union(
      picked.genres,
      common.map(([id]) => id),
    ),
    themes: union(picked.themes, themes),
  }
}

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

/** One query for each pair of one person's own genres. */
const ownPairQueries = ({ genres }: Taste): Query[] =>
  genres.flatMap((x, i) => genres.slice(i + 1).map((y) => query({ with_genres: both(x, y) })))

/** One query for each pair of one person's pick with the other's. */
function pairQueries([a, b]: [Taste, Taste]): Query[] {
  return [
    ...a.genres.flatMap((x) => b.genres.map((y) => query({ with_genres: both(x, y) }))),
    ...a.themes.flatMap((x) => b.themes.map((y) => query({ with_keywords: both(x, y) }, [0, 1]))),
  ]
}

export function createDeck(movies: Movies) {
  /** The movies each person added, and which of all of them to show or to leave out. */
  async function examplesOf(people: [Taste, Taste], signal: AbortSignal) {
    const all = people.flatMap((p) => p.added ?? [])
    const ids = [...new Set(all.map((m) => m.movieId))]
    const fetched = await Promise.all(ids.map((id) => movies.detail(id, signal)))
    const details = new Map(fetched.flatMap((d, i) => (d ? [[ids[i]!, d] as const] : [])))
    const wanted = new Set(all.filter((m) => m.tag === 'want').map((m) => m.movieId))
    // "Something like this" only guides, unless the other person wants to watch it.
    const onlyLiked = new Set(ids.filter((id) => !wanted.has(id)))
    const askedBy = (id: number) =>
      PEOPLE.filter((person) =>
        people[person].added?.some((m) => m.movieId === id && m.tag === 'want'),
      )
    return { details, wanted: [...wanted].map((id) => ({ id, by: askedBy(id) })), onlyLiked }
  }

  async function build(request: Request): Promise<BatchCard[]> {
    const { size, shown, now, signal } = request
    const random: Random = seededRandom(request.seed, request.batchNumber)
    const found = new Map<
      number,
      { movie: Listed; themes: Set<Person>; recommended: Set<Person> }
    >()
    /** Those a query for the decades asked for has turned up. */
    const turnedUp = new Set<number>()
    const examples = await examplesOf(request.people, signal)
    const ofPerson = (person: Person) =>
      (request.people[person].added ?? []).flatMap((m) => examples.details.get(m.movieId) ?? [])
    const people: [Taste, Taste] = [
      profile(request.people[0], ofPerson(0)),
      profile(request.people[1], ofPerson(1)),
    ]
    // Wanted movies skip the quality floor, but never the adult check.
    const wanted = examples.wanted.filter(({ id }) => {
      const detail = examples.details.get(id)
      return detail && !detail.adult && !shown.has(id)
    })

    const decades = request.decades ?? []
    const windows = releaseWindows(now, decades)
    /** The year a movie is listed under, which is its Australian release. */
    const listedYear = (movie: Listed) => Number(movie.releaseDate.slice(0, 4))
    /** The first year of the earliest decade asked for, or nought. */
    const earliest = Number(windows[0]?.from?.slice(0, 4) ?? 0)
    /** TMDB takes one stretch of dates in a query, so each is asked about by itself. */
    const dated = (queries: Query[]) =>
      queries.flatMap((q) =>
        windows.map(({ from, to }) =>
          query(
            {
              ...q.params,
              'primary_release_date.lte': to,
              ...(from && { 'primary_release_date.gte': from }),
            },
            q.themeOf,
          ),
        ),
      )
    const base = {
      include_adult: 'false',
      sort_by: 'popularity.desc',
      'vote_count.gte': String(MIN_VOTES),
      'vote_average.gte': String(MIN_SCORE),
    }

    /** Takes a movie as a candidate, if it may be suggested at all. */
    const consider = (movie: Listed) => {
      if (shown.has(movie.id) || examples.onlyLiked.has(movie.id) || !meetsFloor(movie, now)) {
        return undefined
      }
      const entry = found.get(movie.id) ?? {
        movie,
        themes: new Set<Person>(),
        recommended: new Set<Person>(),
      }
      found.set(movie.id, entry)
      return entry
    }
    const keep = (q: Query, page: Page) => {
      for (const movie of page.movies) {
        const entry = consider(movie)
        if (entry) turnedUp.add(movie.id)
        for (const person of q.themeOf) entry?.themes.add(person)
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

    const score = (
      entry: { movie: Listed; themes: Set<Person>; recommended: Set<Person> },
      person: Person,
    ) => {
      const genres = entry.movie.genreIds.filter((id) => people[person].genres.includes(id))
      return (
        Math.min(genres.length, GENRES_THAT_COUNT) +
        (entry.themes.has(person) ? 2 : 0) +
        (entry.recommended.has(person) ? 3 : 0)
      )
    }
    const candidates = (): Candidate[] =>
      [...found.values()].map((entry) => ({
        id: entry.movie.id,
        scores: [score(entry, 0), score(entry, 1)],
      }))
    const matching = () => candidates().filter((c) => c.scores[0] > 0 || c.scores[1] > 0)
    const sharedCount = () => candidates().filter((c) => c.scores[0] > 0 && c.scores[1] > 0).length

    for (const person of PEOPLE) {
      const lists = await Promise.all(
        ofPerson(person).map((movie) => movies.recommendations(movie.id, signal)),
      )
      // Recommendations are not asked for by date. A listed date is the Australian one, which is
      // no earlier than the first release: one before every decade asked for is out, and any other
      // may be in. Each chosen movie's own page has the last word.
      for (const movie of lists.flat()) {
        if (listedYear(movie) >= earliest) consider(movie)?.recommended.add(person)
      }
    }
    // Movies with two of a person's genres are asked for by name, or few would turn up.
    const own = people.flatMap((p) => random.shuffle(ownPairQueries(p)).slice(0, PAIRS_AT_ONCE))
    const queries = dated([...broadQueries(people), ...own])
    await sample(queries)

    const pairs = random.shuffle(pairQueries(people))
    const enoughShared = 3 * Math.floor(size / 2)
    for (let i = 0; i < pairs.length && sharedCount() < enoughShared; i += PAIRS_AT_ONCE) {
      const group = dated(pairs.slice(i, i + PAIRS_AT_ONCE))
      await sample(group)
      queries.push(...group)
    }

    /** A recommendation listed outside the decades may yet be replaced, so it is not counted on. */
    const countedOn = () =>
      matching().filter(
        (c) => turnedUp.has(c.id) || inDecades(listedYear(found.get(c.id)!.movie), decades),
      )

    // Too few to fill a batch: read on until there are enough or nothing is left.
    const unread = (q: Query) => {
      for (let n = 1; n <= q.totalPages; n++) if (!q.read.has(n)) return n
      return undefined
    }
    while (countedOn().length < size - wanted.length) {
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

    return withDetails(matching(), wanted, examples.details, decades, size, random, signal)
  }

  /**
   * Runtime and rating need each movie's own page. One TMDB no longer has, or that turns out to be
   * from outside the decades asked for, is replaced.
   */
  async function withDetails(
    candidates: Candidate[],
    wanted: Wanted[],
    known: ReadonlyMap<number, Detail>,
    decades: Decade[],
    size: number,
    random: Random,
    signal: AbortSignal,
  ): Promise<BatchCard[]> {
    const asked = new Set(wanted.map((w) => w.id))
    const gone = new Set<number>()
    const details = new Map(known)
    for (;;) {
      const ids = composeBatch(
        candidates.filter((c) => !gone.has(c.id)),
        wanted,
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
      for (const id of ids) {
        const detail = details.get(id)
        if (detail && !asked.has(id) && !inDecades(Number(detail.releaseDate.slice(0, 4)), decades))
          gone.add(id)
      }
      if (ids.every((id) => !gone.has(id))) return ids.map((id) => card(details.get(id)!))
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
