// The TMDB calls the app makes, and the parts of the answers it reads. Nothing here is trusted to
// have the right shape: a field that is missing or odd is left out.
import type { Details } from '../../shared/card.ts'
import { TmdbError, type Gateway, type Kind } from './gateway.ts'

/** A movie as TMDB lists it. */
export interface Listed {
  id: number
  title: string
  overview: string
  genreIds: number[]
  releaseDate: string
  voteAverage: number
  voteCount: number
  posterPath?: string
  adult: boolean
}

export interface Page {
  totalPages: number
  movies: Listed[]
}

/** What one movie's own page adds to the listing. */
export interface Detail extends Listed {
  genres: string[]
  keywordIds: number[]
  runtime?: number
  /** Australian classification. */
  certification?: string
}

type Json = Record<string, unknown>
const record = (value: unknown): Json =>
  typeof value === 'object' && value !== null ? (value as Json) : {}
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(record) : [])
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const number = (value: unknown) => (typeof value === 'number' ? value : 0)

/** A poster path is put into an address, so it may only be a plain file name. */
const poster = (value: unknown) => (/^\/[\w-]+\.\w+$/.test(text(value)) ? text(value) : undefined)

function listed(value: Json): Listed {
  const posterPath = poster(value.poster_path)
  return {
    id: number(value.id),
    title: text(value.title),
    overview: text(value.overview),
    genreIds: Array.isArray(value.genre_ids) ? value.genre_ids.map(number) : [],
    releaseDate: text(value.release_date),
    voteAverage: number(value.vote_average),
    voteCount: number(value.vote_count),
    ...(posterPath && { posterPath }),
    // TMDB marks the mildest adult titles "softcore" and leaves `adult` off.
    adult: value.adult === true || value.softcore === true,
  }
}

function page(body: unknown): Page {
  const { results, total_pages } = record(body)
  if (!Array.isArray(results)) throw new TmdbError('unreachable')
  return {
    // TMDB serves no page past 500.
    totalPages: Math.min(500, number(total_pages)),
    movies: list(results)
      .map(listed)
      .filter((movie) => movie.id && movie.title),
  }
}

/** The first Australian classification, a cinema release before any other. */
function certification(releases: unknown): string | undefined {
  const here = list(record(releases).results).find((r) => r.iso_3166_1 === 'AU')
  const dates = list(here?.release_dates)
  const cinema = (release: Json) => (release.type === 3 ? 0 : release.type === 2 ? 1 : 2)
  return dates
    .sort((a, b) => cinema(a) - cinema(b))
    .map((release) => text(release.certification))
    .find(Boolean)
}

const LOCALE = { language: 'en-AU', region: 'AU' }

export interface Movies {
  discover(query: Record<string, string>, pageNumber: number, signal: AbortSignal): Promise<Page>
  /** Null when TMDB no longer has it. */
  detail(id: number, signal: AbortSignal): Promise<Detail | null>
  /** What TMDB recommends to people who liked a movie. */
  recommendations(id: number, signal: AbortSignal): Promise<Listed[]>
  /** The first ten movies matching a title. Someone is waiting for these. */
  search(text: string, signal?: AbortSignal): Promise<Listed[]>
  /** Director, main cast and trailer, for a card someone has opened. */
  extras(id: number, kind: Kind): Promise<Details>
}

export function createMovies(gateway: Gateway): Movies {
  return {
    async discover(query, pageNumber, signal) {
      return page(
        await gateway.get(
          '/discover/movie',
          { ...LOCALE, ...query, page: String(pageNumber) },
          { kind: 'background', signal },
        ),
      )
    },

    async detail(id, signal) {
      let body: Json
      try {
        body = record(
          await gateway.get(
            `/movie/${String(id)}`,
            { ...LOCALE, append_to_response: 'keywords,release_dates' },
            { kind: 'background', signal },
          ),
        )
      } catch (error) {
        if (error instanceof TmdbError && error.kind === 'not_found') return null
        throw error
      }
      const genres = list(body.genres)
      const runtime = number(body.runtime)
      const rating = certification(body.release_dates)
      return {
        ...listed(body),
        genreIds: genres.map((g) => number(g.id)),
        genres: genres.map((g) => text(g.name)).filter(Boolean),
        keywordIds: list(record(body.keywords).keywords).map((k) => number(k.id)),
        ...(runtime && { runtime }),
        ...(rating && { certification: rating }),
      }
    },

    async recommendations(id, signal) {
      try {
        const path = `/movie/${String(id)}/recommendations`
        return page(await gateway.get(path, LOCALE, { kind: 'background', signal })).movies
      } catch (error) {
        if (error instanceof TmdbError && error.kind === 'not_found') return []
        throw error
      }
    },

    async search(text, signal) {
      const found = await gateway.get(
        '/search/movie',
        { ...LOCALE, query: text, include_adult: 'false' },
        { kind: 'interactive', ...(signal && { signal }) },
      )
      return page(found)
        .movies.filter((movie) => !movie.adult)
        .slice(0, 10)
    },

    async extras(id, kind) {
      const body = record(
        await gateway.get(
          `/movie/${String(id)}`,
          { ...LOCALE, append_to_response: 'credits,videos' },
          { kind },
        ),
      )
      const credits = record(body.credits)
      const director = text(list(credits.crew).find((c) => c.job === 'Director')?.name)
      const cast = list(credits.cast)
        .sort((a, b) => number(a.order) - number(b.order))
        .slice(0, 5)
        .map((c) => text(c.name))
        .filter(Boolean)
      const videos = list(record(body.videos).results).filter(
        // The key goes into a link, so only the characters YouTube uses are let through.
        (v) => v.site === 'YouTube' && v.type === 'Trailer' && /^[\w-]+$/.test(text(v.key)),
      )
      const trailer = videos.find((v) => v.official === true) ?? videos[0]
      return {
        cast,
        ...(director && { director }),
        ...(trailer && { trailerUrl: `https://www.youtube.com/watch?v=${text(trailer.key)}` }),
      }
    },
  }
}
