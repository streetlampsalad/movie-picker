import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { systemClock } from '../../src/server/clock.ts'
import { loadConfig } from '../../src/server/config.ts'
import { createApp } from '../../src/server/http/app.ts'
import { openStore } from '../../src/server/store/store.ts'

let folder: string

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'movie-picker-'))
  await mkdir(join(folder, 'web', 'assets'), { recursive: true })
  await writeFile(join(folder, 'web', 'index.html'), '<title>Movie Picker</title>')
  await writeFile(join(folder, 'web', 'assets', 'index-abc.js'), 'export {}')
  await writeFile(join(folder, 'secret.txt'), 'not for phones')
})
afterAll(() => rm(folder, { recursive: true, force: true }))

const deps = {
  webRoot: '',
  clock: systemClock,
  config: { imageBase: '' },
  tmdb: { apiBase: 'http://tmdb.test/3' },
  notices: { delayMs: 2000, giveUpMs: 30_000 },
}
const create = (store = openStore(':memory:')) =>
  createApp({ ...deps, store, webRoot: join(folder, 'web') }).app
const app = () => create()

describe('server', () => {
  test('the health check says the server and database are up', async () => {
    const response = await app().request('/api/health')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  })

  test('the health check answers 503 when the database cannot be read', async () => {
    const store = openStore(':memory:')
    const broken = create(store)
    store.close()
    expect((await broken.request('/api/health')).status).toBe(503)
  })

  test('serves the web app, caching only the files with a hash in their name', async () => {
    const page = await app().request('/')
    expect(await page.text()).toContain('Movie Picker')
    expect(page.headers.get('Cache-Control')).toBe('no-cache')
    const asset = await app().request('/assets/index-abc.js')
    expect(asset.headers.get('Cache-Control')).toContain('immutable')
  })

  test('answers unknown API paths with 404 and serves nothing outside the web folder', async () => {
    expect((await app().request('/api/nothing')).status).toBe(404)
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt']) {
      expect((await app().request(path)).status).toBe(404)
    }
  })

  test('keeps the database when it is opened again', () => {
    const path = join(folder, 'movie-picker.db')
    openStore(path).close()
    const store = openStore(path)
    expect(() => {
      store.ping()
    }).not.toThrow()
    store.close()
  })

  test('reads the port and data folder, and refuses a bad port', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      dataDir: '/data',
      imageBase: 'https://image.tmdb.org/t/p',
      tmdb: { apiBase: 'https://api.themoviedb.org/3', maxPerSecond: 20, maxInFlight: 4 },
      notices: { delayMs: 2000, giveUpMs: 30_000 },
    })
    expect(
      loadConfig({ PORT: '0', DATA_DIR: '/tmp/x', PUBLIC_URL: 'http://home:3000' }),
    ).toMatchObject({ port: 0, dataDir: '/tmp/x', publicUrl: 'http://home:3000' })
    expect(() => loadConfig({ PORT: 'three' })).toThrow('PORT')
    expect(() => loadConfig({ TMDB_MAX_PER_SECOND: '0' })).toThrow('TMDB_MAX_PER_SECOND')
    // A seed is for tests, and does nothing on the computer at home.
    expect(loadConfig({ FIXED_SEED: '7' }).fixedSeed).toBeUndefined()
    expect(loadConfig({ FIXED_SEED: '7', NODE_ENV: 'test' }).fixedSeed).toBe(7)
  })
})
