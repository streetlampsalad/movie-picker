import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import type { Health } from '../../shared/health.ts'
import type { Store } from '../store/store.ts'

export interface AppDeps {
  store: Store
  /** Folder holding the built web app. */
  webRoot: string
}

export function createApp({ store, webRoot }: AppDeps): Hono {
  const app = new Hono()

  app.get('/api/health', (c) => {
    try {
      store.ping()
    } catch (error) {
      console.error('Health check: the database cannot be read', error)
      return c.json<Health>({ status: 'unavailable' }, 503)
    }
    return c.json<Health>({ status: 'ok' })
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

  return app
}
