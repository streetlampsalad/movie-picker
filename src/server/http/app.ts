import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { z } from 'zod'
import type { Health } from '../../shared/health.ts'
import type { AppConfig } from '../../shared/view.ts'
import type { Clock } from '../clock.ts'
import { createGame, type Outcome } from '../game/game.ts'
import type { Store } from '../store/store.ts'
import { device, type DeviceEnv } from './device.ts'
import { viewStream } from './events.ts'
import { actionBody, joinBody, startBody } from './schemas.ts'

export interface AppDeps {
  store: Store
  clock: Clock
  /** Folder holding the built web app. */
  webRoot: string
  config: AppConfig
}

/** Requests that change something must come from the app's own page. */
function fromOwnPage({ headers }: Request): boolean {
  const type = headers.get('content-type') ?? ''
  const origin = URL.parse(headers.get('origin') ?? '')
  return type.startsWith('application/json') && origin?.host === headers.get('host')
}

export function createApp({ store, clock, webRoot, config }: AppDeps) {
  const game = createGame({ store, clock })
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
      game.close()
    },
  }
}
