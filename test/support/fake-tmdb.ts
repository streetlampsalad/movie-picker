// A stand-in for TMDB: the same paths and shapes, made-up movies, local posters, and faults on demand.
// Tests drive it through the returned object, or over HTTP at /__control.
import type { AddressInfo } from 'node:net'
import { serve, type HttpBindings } from '@hono/node-server'
import { Hono } from 'hono'
import { systemClock, type Clock } from '../../src/server/clock.ts'
import { GENRES } from '../../src/shared/catalogue.ts'
import { MOVIES, USUAL_WATCH, type FakeMovie, type FakeWatch } from './movies.ts'

const PAGE_SIZE = 20

/** Applies to requests whose path starts with `path`, until used `times` times. */
export interface Fault {
  path: string
  times?: number
  /** Answer with this status, such as 429 or 500. */
  status?: number
  /** Value of the Retry-After header: seconds, or an HTTP date. */
  retryAfter?: string
  /** Wait this long before answering. */
  delayMs?: number
  /** Drop the connection without answering. */
  unreachable?: boolean
}

export interface LoggedRequest {
  at: number
  path: string
  query: Record<string, string | undefined>
  status: number
}

export interface FakeTmdbOptions {
  movies?: readonly FakeMovie[]
  clock?: Clock
  /** If set, API requests must send it as a bearer token. */
  token?: string
  /** Answer 429 to requests beyond this many in any one second. */
  maxPerSecond?: number
  /** Address the image links point at, when it differs from the address being listened on. */
  publicHost?: string
}

export interface FakeTmdb {
  apiBase: string
  imageBase: string
  addFault(fault: Fault): void
  /** Clears faults and the log. */
  reset(): void
  requests(): LoggedRequest[]
  close(): Promise<void>
}

const listed = (movie: FakeMovie) => ({
  adult: movie.adult,
  backdrop_path: null,
  genre_ids: movie.genre_ids,
  id: movie.id,
  title: movie.title,
  original_language: 'en',
  original_title: movie.title,
  overview: movie.overview,
  popularity: movie.popularity,
  poster_path: movie.poster_path,
  release_date: movie.au_release_date ?? movie.release_date,
  softcore: false,
  video: false,
  vote_average: movie.vote_average,
  vote_count: movie.vote_count,
})

function page(movies: FakeMovie[], number: number) {
  return {
    page: number,
    results: movies.slice((number - 1) * PAGE_SIZE, number * PAGE_SIZE).map(listed),
    total_pages: Math.ceil(movies.length / PAGE_SIZE),
    total_results: movies.length,
  }
}

/** TMDB's filter syntax: "a|b" matches either, "a,b" needs both. */
function matches(filter: string | undefined, values: number[]): boolean {
  if (!filter) return true
  const has = (id: string) => values.includes(Number(id))
  return filter.includes('|') ? filter.split('|').some(has) : filter.split(',').every(has)
}

function discover(
  movies: readonly FakeMovie[],
  query: Record<string, string | undefined>,
): FakeMovie[] {
  return movies
    .filter(
      (m) =>
        (query.include_adult === 'true' || !m.adult) &&
        matches(query.with_genres, m.genre_ids) &&
        matches(query.with_keywords, m.keyword_ids) &&
        m.vote_count >= Number(query['vote_count.gte'] ?? 0) &&
        m.vote_average >= Number(query['vote_average.gte'] ?? 0) &&
        m.release_date >= (query['primary_release_date.gte'] ?? '') &&
        m.release_date <= (query['primary_release_date.lte'] ?? '9999-12-31'),
    )
    .sort((a, b) => b.popularity - a.popularity || a.id - b.id)
}

/** Movies that share a keyword or first genre, most popular first. Stable for a given set. */
function recommended(movies: readonly FakeMovie[], movie: FakeMovie): FakeMovie[] {
  return movies
    .filter(
      (m) =>
        m.id !== movie.id &&
        !m.adult &&
        (m.keyword_ids.some((k) => movie.keyword_ids.includes(k)) ||
          m.genre_ids[0] === movie.genre_ids[0]),
    )
    .sort((a, b) => b.popularity - a.popularity || a.id - b.id)
    .slice(0, 40)
}

function detail(movies: readonly FakeMovie[], movie: FakeMovie, append: string[]) {
  const { genre_ids, ...fields } = { ...listed(movie), release_date: movie.release_date }
  const extras: Record<string, unknown> = {
    keywords: { keywords: movie.keyword_ids.map((id) => ({ id, name: `keyword ${String(id)}` })) },
    credits: {
      cast: [1, 2, 3, 4].map((n) => ({
        name: `Actor ${String(n)}`,
        character: `Role ${String(n)}`,
        order: n - 1,
      })),
      crew: [{ name: 'A Director', job: 'Director' }],
    },
    videos: {
      results: [
        { site: 'YouTube', type: 'Trailer', key: `trailer-${String(movie.id)}`, official: true },
      ],
    },
    release_dates: {
      results: [
        {
          iso_3166_1: 'AU',
          release_dates: [
            {
              certification: movie.certification,
              type: 3,
              release_date: `${movie.release_date}T00:00:00.000Z`,
            },
          ],
        },
      ],
    },
    recommendations: page(recommended(movies, movie), 1),
  }
  return {
    ...fields,
    genres: GENRES.filter((g) => genre_ids.includes(g.id)),
    runtime: movie.runtime,
    ...Object.fromEntries(
      append.filter((name) => name in extras).map((name) => [name, extras[name]]),
    ),
  }
}

/** TMDB's answer for where a movie can be watched. It has no `AU` entry when nowhere here does. */
function providers(movie: FakeMovie) {
  const offers = Object.entries(movie.watch ?? USUAL_WATCH) as [keyof FakeWatch, string[]][]
  const names = [...new Set(offers.flatMap(([, services]) => services))]
  const entry = (name: string) => {
    const id = names.indexOf(name) + 1
    return {
      logo_path: `/logo-${String(id)}.jpg`,
      provider_id: id,
      provider_name: name,
      display_priority: id,
    }
  }
  const au = {
    link: `https://www.themoviedb.org/movie/${String(movie.id)}/watch?locale=AU`,
    ...Object.fromEntries(offers.map(([kind, services]) => [kind, services.map(entry)])),
  }
  return { id: movie.id, results: offers.length ? { AU: au } : {} }
}

const escapeXml = (text: string) => text.replace(/[<>&'"]/g, (c) => `&#${String(c.charCodeAt(0))};`)

/** A 2:3 poster drawn from the movie's id and title. */
function poster(movie: FakeMovie, width: number): string {
  const hue = (movie.id * 47) % 360
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(width * 1.5)}" viewBox="0 0 200 300"><rect width="200" height="300" fill="hsl(${String(hue)} 45% 35%)"/><circle cx="100" cy="110" r="55" fill="hsl(${String((hue + 40) % 360)} 55% 60%)"/><text x="100" y="230" font-family="sans-serif" font-size="14" fill="white" text-anchor="middle">${escapeXml(movie.title)}</text></svg>`
}

export async function startFakeTmdb(options: FakeTmdbOptions = {}): Promise<FakeTmdb> {
  const movies = options.movies ?? MOVIES
  const clock = options.clock ?? systemClock
  const byId = new Map(movies.map((m) => [m.id, m]))
  let faults: Fault[] = []
  let log: LoggedRequest[] = []
  let recent: number[] = []
  let imageBase = ''

  const app = new Hono<{ Bindings: HttpBindings }>()
  const refused = (code: number, message: string) => ({
    success: false,
    status_code: code,
    status_message: message,
  })

  app.post('/__control/faults', async (c) => {
    faults.push(await c.req.json<Fault>())
    return c.body(null, 204)
  })
  app.post('/__control/reset', (c) => {
    faults = []
    log = []
    recent = []
    return c.body(null, 204)
  })
  app.get('/__control/log', (c) => c.json(log))

  app.use('/3/*', async (c, next) => {
    const entry = { at: clock.now(), path: c.req.path, query: c.req.query(), status: 0 }
    log.push(entry)
    const fault = faults.find((f) => c.req.path.startsWith(f.path) && (f.times ?? Infinity) > 0)
    if (fault) {
      if (fault.times !== undefined) fault.times -= 1
      if (fault.delayMs)
        await new Promise<void>((done) => clock.setTimeout(done, fault.delayMs ?? 0))
      if (fault.unreachable) {
        c.env.incoming.socket.destroy()
        return c.body(null)
      }
      if (fault.status) {
        entry.status = fault.status
        const headers: Record<string, string> = fault.retryAfter
          ? { 'Retry-After': fault.retryAfter }
          : {}
        return c.json(
          refused(fault.status, 'A fault a test asked for'),
          fault.status as 429,
          headers,
        )
      }
    }
    if (options.maxPerSecond !== undefined) {
      recent = recent.filter((at) => at > entry.at - 1000)
      if (recent.length >= options.maxPerSecond) {
        entry.status = 429
        return c.json(refused(25, 'Your request count is over the allowed limit.'), 429, {
          'Retry-After': '1',
        })
      }
      recent.push(entry.at)
    }
    if (options.token && c.req.header('Authorization') !== `Bearer ${options.token}`) {
      entry.status = 401
      return c.json(refused(7, 'Invalid API key: You must be granted a valid key.'), 401)
    }
    await next()
    entry.status = c.res.status
  })

  app.get('/3/configuration', (c) =>
    c.json({
      images: {
        base_url: `${imageBase}/`,
        secure_base_url: `${imageBase}/`,
        poster_sizes: ['w92', 'w154', 'w185', 'w342', 'w500', 'w780', 'original'],
      },
    }),
  )
  app.get('/3/genre/movie/list', (c) => c.json({ genres: GENRES }))
  app.get('/3/discover/movie', (c) =>
    c.json(page(discover(movies, c.req.query()), Number(c.req.query('page') ?? 1))),
  )
  app.get('/3/search/movie', (c) => {
    const text = (c.req.query('query') ?? '').toLowerCase()
    const found = movies
      .filter((m) => text && m.title.toLowerCase().includes(text))
      .filter((m) => c.req.query('include_adult') === 'true' || !m.adult)
      .sort((a, b) => b.popularity - a.popularity || a.id - b.id)
    return c.json(page(found, Number(c.req.query('page') ?? 1)))
  })
  app.get('/3/movie/:id', (c) => {
    const movie = byId.get(Number(c.req.param('id')))
    if (!movie) return c.json(refused(34, 'The resource you requested could not be found.'), 404)
    return c.json(detail(movies, movie, (c.req.query('append_to_response') ?? '').split(',')))
  })
  app.get('/3/movie/:id/recommendations', (c) => {
    const movie = byId.get(Number(c.req.param('id')))
    if (!movie) return c.json(refused(34, 'The resource you requested could not be found.'), 404)
    return c.json(page(recommended(movies, movie), Number(c.req.query('page') ?? 1)))
  })
  app.get('/3/movie/:id/watch/providers', (c) => {
    const movie = byId.get(Number(c.req.param('id')))
    if (!movie) return c.json(refused(34, 'The resource you requested could not be found.'), 404)
    return c.json(providers(movie))
  })
  app.get('/t/p/:size/:file', (c) => {
    if (c.req.param('file').startsWith('logo-')) {
      const square =
        '<svg xmlns="http://www.w3.org/2000/svg" width="92" height="92"><rect width="92" height="92" fill="#567"/></svg>'
      return c.body(square, 200, { 'Content-Type': 'image/svg+xml' })
    }
    const id = /^poster-(\d+)\.jpg$/.exec(c.req.param('file'))?.[1]
    const movie = byId.get(Number(id))
    if (!movie) return c.notFound()
    const width = Number(c.req.param('size').slice(1)) || 500
    return c.body(poster(movie, width), 200, {
      'Content-Type': 'image/svg+xml',
      'Access-Control-Allow-Origin': '*',
      // TMDB's image server lets a phone keep a poster.
      'Cache-Control': 'public, max-age=31536000',
    })
  })

  const { server, port } = await new Promise<{ server: ReturnType<typeof serve>; port: number }>(
    (done) => {
      const started = serve(
        { fetch: app.fetch, port: 0, hostname: '127.0.0.1' },
        (info: AddressInfo) => {
          done({ server: started, port: info.port })
        },
      )
    },
  )
  const origin = `http://${options.publicHost ?? '127.0.0.1'}:${String(port)}`
  imageBase = `${origin}/t/p`

  return {
    apiBase: `${origin}/3`,
    imageBase,
    addFault: (fault) => faults.push({ ...fault }),
    reset() {
      faults = []
      log = []
      recent = []
    },
    requests: () => [...log],
    close: () =>
      new Promise((done) => {
        if ('closeAllConnections' in server) server.closeAllConnections()
        server.close(() => {
          done()
        })
      }),
  }
}
