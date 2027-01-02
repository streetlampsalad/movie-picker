import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { z } from 'zod'
import type { Health } from '../../shared/health.ts'
import type { AppConfig } from '../../shared/view.ts'
import type { Clock } from '../clock.ts'
import { createDeck } from '../deck/builder.ts'
import { createGame, type Outcome } from '../game/game.ts'
import { createPreparer, type Notices, type Preparer } from '../game/preparer.ts'
import type { Store } from '../store/store.ts'
import { createGateway, TmdbError, type GatewayOptions } from '../tmdb/gateway.ts'
import { createMovies } from '../tmdb/movies.ts'
import { device, type DeviceEnv } from './device.ts'
import { viewStream } from './events.ts'
import { actionBody, joinBody, searchQuery, startBody } from './schemas.ts'

export interface AppDeps {
  store: Store
  clock: Clock
  /** Folder holding the built web app. */
  webRoot: string
  config: AppConfig
  tmdb: Omit<GatewayOptions, 'clock'>
  notices: Notices
  fixedSeed?: number | undefined
}

/** Requests that change something must come from the app's own page. */
function fromOwnPage({ headers }: Request): boolean {
  const type = headers.get('content-type') ?? ''
  const origin = URL.parse(headers.get('origin') ?? '')
  return type.startsWith('application/json') && origin?.host === headers.get('host')
}

export function createApp({ store, clock, webRoot, config, tmdb, notices, fixedSeed }: AppDeps) {
  const gateway = createGateway({ ...tmdb, clock })
  const movies = createMovies(gateway)
  const game = createGame({
    store,
    clock,
    fixedSeed,
    preparing: (sessionId) => preparer.status(sessionId),
    retry: (sessionId) => {
      preparer.retry(sessionId)
    },
  })
  const preparer: Preparer = createPreparer({
    store,
    gateway,
    clock,
    notices,
    deck: createDeck(movies),
    changed: () => {
      game.refresh()
    },
    finished: (sessionId, batch) => {
      game.finishPreparing(sessionId, batch)
    },
  })
  game.onChange(() => {
    preparer.sync()
  })
  // A restarted server picks up a session that was waiting for movies.
  preparer.sync()
  const app = new Hono<DeviceEnv>()

  app.get('/api/health', (c) => {
    try {
      store.ping()
    } catch (error) {
      console.error('Health check: the database cannot be read', error)
      return c.json<Health>({ status: 'unavailable' }, 503)
    }
    return c.json<Health>({ status: 'ok' })
  })

  app.use('*', device)
  app.use('/api/*', async (c, next) => {
    if (c.req.method !== 'GET' && !fromOwnPage(c.req.raw))
      return c.json({ error: 'forbidden' }, 403)
    await next()
    c.header('Cache-Control', 'no-store')
  })
  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024 }))

  /** Reads and checks a body, or answers 400. */
  async function body<T>(request: Request, schema: z.ZodType<T>): Promise<T | null> {
    const parsed = schema.safeParse(await request.json().catch(() => null))
    return parsed.success ? parsed.data : null
  }
  const badRequest = (c: Context) => c.json({ error: 'bad_request' }, 400)

  /** Every change is answered with the caller's view, refused or not. */
  const answer = (c: Context<DeviceEnv>, outcome: Outcome) => {
    const view = game.view(c.get('device'))
    return outcome.ok
      ? c.json({ view })
      : c.json({ error: outcome.error, view }, outcome.status as ContentfulStatusCode)
  }

  app.get('/api/config', (c) => c.json<AppConfig>(config))
  app.get('/api/view', (c) => c.json(game.view(c.get('device'))))
  app.get('/api/events', (c) => viewStream(c, game, clock))

  app.post('/api/sessions', async (c) => {
    const given = await body(c.req.raw, startBody)
    if (!given) return badRequest(c)
    return answer(c, game.start(c.get('device'), given.name, given.replace))
  })
  app.post('/api/sessions/:id/join', async (c) => {
    const given = await body(c.req.raw, joinBody)
    if (!given) return badRequest(c)
    return answer(c, game.join(c.get('device'), c.req.param('id'), given.name))
  })
  app.delete('/api/sessions/:id', (c) => answer(c, game.end(c.get('device'), c.req.param('id'))))
  app.post('/api/sessions/:id/actions', async (c) => {
    const action = await body(c.req.raw, actionBody)
    if (!action) return badRequest(c)
    return answer(c, game.act(c.get('device'), c.req.param('id'), action))
  })

  /** Answers with why TMDB could not serve a request someone is waiting for. */
  const tmdbFailed = (c: Context, error: unknown) => {
    if (!(error instanceof TmdbError)) throw error
    if (error.kind === 'not_found') return c.json({ error: 'not_found' }, 404)
    return c.json({ error: error.kind, retryAfterMs: error.retryAfterMs }, 503)
  }

  app.get('/api/search', async (c) => {
    if (!game.isParticipant(c.get('device'))) return c.json({ error: 'not_joined' }, 409)
    const query = searchQuery.safeParse(c.req.query('q'))
    if (!query.success) return badRequest(c)
    try {
      const found = await movies.search(query.data)
      return c.json({
        results: found.map((movie) => {
          const year = Number(movie.releaseDate.slice(0, 4))
          return {
            movieId: movie.id,
            title: movie.title,
            ...(year && { year }),
            ...(movie.posterPath && { posterPath: movie.posterPath }),
            genreIds: movie.genreIds,
          }
        }),
      })
    } catch (error) {
      return tmdbFailed(c, error)
    }
  })

  /** Something about one movie, for a person in the session who is waiting for it. */
  const aboutMovie = async (c: Context<DeviceEnv>, fetch: (id: number) => Promise<object>) => {
    if (!game.isParticipant(c.get('device'))) return c.json({ error: 'not_joined' }, 409)
    const id = Number(c.req.param('id'))
    if (!Number.isSafeInteger(id) || id <= 0) return badRequest(c)
    try {
      return c.json(await fetch(id))
    } catch (error) {
      return tmdbFailed(c, error)
    }
  }
  app.get('/api/movies/:id', (c) => aboutMovie(c, (id) => movies.extras(id, 'interactive')))
  app.get('/api/movies/:id/watch', (c) => aboutMovie(c, (id) => movies.watch(id)))

  app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

  app.use(
    '*',
    serveStatic({
      root: webRoot,
      onFound: (_path, c) => {
        // Built assets have a hash in their name. Everything else is checked on each load.
        const hashed = c.req.path.startsWith('/assets/')
        c.header('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache')
      },
    }),
  )

  return {
    app: app as unknown as Hono,
    close: () => {
      preparer.close()
      game.close()
    },
  }
}
