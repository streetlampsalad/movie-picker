// The TMDB calls the deck makes, answered from a list in memory, for tests of the deck alone.
import type { Movies, Listed, Detail } from '../../src/server/tmdb/movies.ts'
import { GENRES } from '../../src/shared/catalogue.ts'
import type { FakeMovie } from './movies.ts'

const listed = (movie: FakeMovie): Listed => ({
  id: movie.id,
  title: movie.title,
  overview: movie.overview,
  genreIds: movie.genre_ids,
  releaseDate: movie.au_release_date ?? movie.release_date,
  voteAverage: movie.vote_average,
  voteCount: movie.vote_count,
  ...(movie.poster_path && { posterPath: movie.poster_path }),
  adult: movie.adult,
})

const detail = (movie: FakeMovie): Detail => ({
  ...listed(movie),
  releaseDate: movie.release_date,
  genres: GENRES.filter((g) => movie.genre_ids.includes(g.id)).map((g) => g.name),
  keywordIds: movie.keyword_ids,
  runtime: movie.runtime,
})

/** "a|b" matches either, "a,b" needs both. */
const matches = (filter: string | undefined, values: number[]) =>
  !filter ||
  (filter.includes('|')
    ? filter.split('|').some((id) => values.includes(Number(id)))
    : filter.split(',').every((id) => values.includes(Number(id))))

export function memoryMovies(
  movies: readonly FakeMovie[],
  recommended: Record<number, number[]> = {},
): Movies {
  const byId = new Map(movies.map((m) => [m.id, m]))
  const page = (found: readonly FakeMovie[], number: number) => ({
    totalPages: Math.ceil(found.length / 20),
    movies: found.slice((number - 1) * 20, number * 20).map(listed),
  })
  return {
    discover(query, number) {
      const found = movies.filter(
        (m) =>
          matches(query.with_genres, m.genre_ids) &&
          matches(query.with_keywords, m.keyword_ids) &&
          m.release_date >= (query['primary_release_date.gte'] ?? '') &&
          m.release_date <= (query['primary_release_date.lte'] ?? '9999-12-31'),
      )
      return Promise.resolve(page(found, number))
    },
    detail(id) {
      const movie = byId.get(id)
      return Promise.resolve(movie ? detail(movie) : null)
    },
    recommendations(id) {
      const ids = recommended[id] ?? []
      return Promise.resolve(ids.flatMap((i) => (byId.get(i) ? [listed(byId.get(i)!)] : [])))
    },
    search: () => Promise.resolve([]),
    extras: () => Promise.resolve({ cast: [] }),
    watch: () => Promise.resolve({ stream: [], rentOrBuy: [] }),
  }
}
