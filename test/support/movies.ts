// Made-up movies in TMDB's shape. They are generated from a fixed seed, so every run sees the same ones.
import { GENRES, THEMES } from '../../src/shared/catalogue.ts'

export interface FakeMovie {
  id: number
  title: string
  overview: string
  genre_ids: number[]
  keyword_ids: number[]
  release_date: string
  /** When it reached Australia, if that differs. TMDB's lists give this date, its own page the first. */
  au_release_date?: string
  vote_average: number
  vote_count: number
  popularity: number
  runtime: number
  /** Australian classification, or '' when TMDB has none. */
  certification: string
  poster_path: string | null
  adult: boolean
  /** Where it can be watched in Australia, if not the usual made-up services. `{}` is nowhere. */
  watch?: FakeWatch
}

/** Service names under TMDB's kinds of offer. */
export type FakeWatch = Partial<Record<'flatrate' | 'free' | 'ads' | 'rent' | 'buy', string[]>>

/** What a movie offers unless it says otherwise, with the copies TMDB lists beside a service. */
export const USUAL_WATCH: FakeWatch = {
  flatrate: ['Fakeflix', 'Fakeflix Amazon Channel', 'Fakeflix Standard with Ads'],
  free: ['Free Telly'],
  rent: ['Corner Video'],
  buy: ['Corner Video', 'Film Shop'],
}

/** Movies that sit on an edge of a rule. Tests refer to them by name. */
export const EDGE = {
  noPoster: 900001,
  noCertification: 900002,
  longDescription: 900003,
  fewVotes: 900004,
  adult: 900005,
  unreleased: 900006,
  /** Two movies with one title, from different years. */
  sameTitle: 900007,
  sameTitleOlder: 900008,
} as const

const MOVIES_PER_THEME = 72

// mulberry32: a small seeded random number generator.
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FIRST = [
  'Amber',
  'Quiet',
  'Paper',
  'Copper',
  'Distant',
  'Velvet',
  'Hollow',
  'Salt',
  'Northern',
]
const SECOND = ['Harbour', 'Orchard', 'Signal', 'Lantern', 'Crossing', 'Meridian', 'Ledger', 'Tide']
const CERTIFICATIONS = ['G', 'PG', 'M', 'MA15+']

const movie = (id: number, overrides: Partial<FakeMovie>): FakeMovie => ({
  id,
  title: `Made-up Movie ${String(id)}`,
  overview: 'A made-up story for tests.',
  genre_ids: [18],
  keyword_ids: [],
  release_date: '2015-06-01',
  vote_average: 7,
  vote_count: 1000,
  popularity: 10,
  runtime: 100,
  certification: 'M',
  poster_path: `/poster-${String(id)}.jpg`,
  adult: false,
  ...overrides,
})

function generate(): FakeMovie[] {
  const random = seeded(2027)
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T
  const movies: FakeMovie[] = []

  for (const [themeIndex, theme] of THEMES.entries()) {
    for (let i = 0; i < MOVIES_PER_THEME; i++) {
      const id = 100000 + themeIndex * 1000 + i
      // The first genre goes round in turn, so that every genre gets its share of every theme.
      const first = GENRES[(themeIndex + i) % GENRES.length]?.id ?? 18
      const second = pick(GENRES).id
      movies.push(
        movie(id, {
          title: `${pick(FIRST)} ${pick(SECOND)} ${String(id - 100000)}`,
          overview: `A made-up ${theme.name.toLowerCase()} story used in tests.`,
          genre_ids: [...new Set([first, second])],
          keyword_ids: random() < 0.15 ? [...new Set([theme.id, pick(THEMES).id])] : [theme.id],
          release_date: `${String(1980 + Math.floor(random() * 45))}-0${String(1 + Math.floor(random() * 9))}-15`,
          vote_average: Math.round((6 + random() * 3) * 10) / 10,
          vote_count: 200 + Math.floor(random() * 20000),
          popularity: Math.round(random() * 100000) / 1000,
          runtime: 80 + Math.floor(random() * 90),
          certification: pick(CERTIFICATIONS),
        }),
      )
    }
  }

  movies.push(
    movie(EDGE.noPoster, { title: 'No Poster', poster_path: null }),
    movie(EDGE.noCertification, { title: 'No Rating', certification: '' }),
    movie(EDGE.longDescription, {
      title: 'A Very Long Description',
      overview: 'This made-up description goes on and on, to test how a card cuts it off. '.repeat(
        15,
      ),
    }),
    movie(EDGE.fewVotes, { title: 'Hardly Seen', vote_count: 50 }),
    movie(EDGE.adult, { title: 'Adults Only', adult: true }),
    movie(EDGE.unreleased, { title: 'Not Out Yet', release_date: '2099-01-01' }),
    movie(EDGE.sameTitle, { title: 'The Twin', release_date: '2019-03-01' }),
    movie(EDGE.sameTitleOlder, { title: 'The Twin', release_date: '1984-03-01' }),
  )
  return movies
}

export const MOVIES: readonly FakeMovie[] = generate()
