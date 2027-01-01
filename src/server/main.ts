import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { serve } from '@hono/node-server'
import { loadConfig } from './config.ts'
import { createApp } from './http/app.ts'
import { openStore } from './store/store.ts'

const config = loadConfig(process.env)
mkdirSync(config.dataDir, { recursive: true })
const store = openStore(join(config.dataDir, 'movie-picker.db'))
const app = createApp({ store, webRoot: resolve(import.meta.dirname, '../../dist/web') })

const server = serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, (info) => {
  console.log(`Movie Picker listening on port ${String(info.port)}`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close()
    store.close()
    process.exit(0)
  })
}
