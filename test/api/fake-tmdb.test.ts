import { readFileSync } from 'node:fs'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { checkToken } from '../../src/server/tmdb/check-token.ts'
import { createFakeClock } from '../support/fake-clock.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { EDGE } from '../support/movies.ts'

interface Page {
  total_pages: number
  results: { id: number; genre_ids: number[] }[]
}

const clock = createFakeClock()
let tmdb: FakeTmdb

beforeAll(async () => {
  tmdb = await startFakeTmdb({ clock })
})
afterAll(() => tmdb.close())
afterEach(() => {
  tmdb.reset()
})

const get = (path: string) => fetch(tmdb.apiBase + path)
const json = async <T>(path: string) => (await (await get(path)).json()) as T

/** The keys of a saved real response, from docs/research/tmdb/samples/. */
function sample(name: string): Record<string, unknown> {
  const url = new URL(`../../docs/research/tmdb/samples/${name}.json`, import.meta.url)
  return (JSON.parse(readFileSync(url, 'utf8')) as { response: Record<string, unknown> }).response
}

describe('fake tmdb', () => {
  test('answers discover in the shape of a real response', async () => {
    const real = sample('discover-genres') as unknown as { results: object[] }
    const fake = await json<Page>('/discover/movie?with_genres=35')
    expect(Object.keys(fake).sort()).toEqual(Object.keys(real).sort())
    expect(Object.keys(fake.results[0] ?? {}).sort()).toEqual(
      Object.keys(real.results[0] ?? {}).sort(),
    )
  })

  test('has every movie detail field that a real response has, among those the app reads', async () => {
    const real = sample('movie-detail')
    const fake = await json<Record<string, unknown>>(
      '/movie/100000?append_to_response=keywords,credits,videos,release_dates',
    )
    for (const key of Object.keys(fake)) expect(Object.keys(real)).toContain(key)
  })

  test('filters discover by genre, theme and quality, 20 to a page', async () => {
    const page = await json<Page>('/discover/movie?with_genres=35|27&with_keywords=10051&page=1')
    expect(page.results.length).toBeGreaterThan(0)
    for (const movie of page.results) {
      expect(movie.genre_ids.includes(35) || movie.genre_ids.includes(27)).toBe(true)
    }
    const floor = await json<Page>('/discover/movie?with_genres=18&vote_count.gte=200&page=1')
    expect(floor.results).toHaveLength(20)
    expect(floor.results.map((m) => m.id)).not.toContain(EDGE.fewVotes)
  })

  test('serves a local poster', async () => {
    const response = await fetch(`${tmdb.imageBase}/w500/poster-100000.jpg`)
    expect(response.headers.get('Content-Type')).toBe('image/svg+xml')
    expect(await response.text()).toContain('width="500" height="750"')
  })

  test('gives a fault as many times as asked, with Retry-After, and logs each request', async () => {
    tmdb.addFault({ path: '/3/configuration', status: 429, retryAfter: '3', times: 2 })
    const first = await get('/configuration')
    expect(first.status).toBe(429)
    expect(first.headers.get('Retry-After')).toBe('3')
    clock.advance(1000)
    expect((await get('/configuration')).status).toBe(429)
    expect((await get('/configuration')).status).toBe(200)
    const log = tmdb.requests()
    expect(log.map((r) => r.status)).toEqual([429, 429, 200])
    expect((log[1]?.at ?? 0) - (log[0]?.at ?? 0)).toBe(1000)
  })

  test('can be unreachable', async () => {
    tmdb.addFault({ path: '/3/', unreachable: true, times: 1 })
    await expect(get('/configuration')).rejects.toThrow()
    expect((await get('/configuration')).status).toBe(200)
  })

  test('can be slow', async () => {
    tmdb.addFault({ path: '/3/configuration', delayMs: 5000, times: 1 })
    let answered = false
    const request = get('/configuration').then(() => (answered = true))
    await expect.poll(() => tmdb.requests()).toHaveLength(1)
    expect(answered).toBe(false)
    clock.advance(5000)
    await request
  })

  test('takes faults over HTTP too', async () => {
    const control = tmdb.apiBase.replace(/\/3$/, '/__control')
    await fetch(`${control}/faults`, {
      method: 'POST',
      body: JSON.stringify({ path: '/3/', status: 500 }),
    })
    expect((await get('/configuration')).status).toBe(500)
    await fetch(`${control}/reset`, { method: 'POST' })
    expect((await get('/configuration')).status).toBe(200)
  })

  test('can hold callers to a number of requests a second', async () => {
    const limited = await startFakeTmdb({ clock, maxPerSecond: 2 })
    const status = async () => (await fetch(`${limited.apiBase}/configuration`)).status
    expect([await status(), await status(), await status()]).toEqual([200, 200, 429])
    clock.advance(1001)
    expect(await status()).toBe(200)
    await limited.close()
  })
})

describe('token check', () => {
  let guarded: FakeTmdb
  beforeAll(async () => {
    guarded = await startFakeTmdb({ token: 'right-token' })
  })
  afterAll(() => guarded.close())

  test('accepts a working token', async () => {
    expect(await checkToken(guarded.apiBase, 'right-token')).toEqual({
      ok: true,
      message: 'TMDB accepted the token.',
    })
  })

  test('explains a refused or missing token without printing it', async () => {
    const refused = await checkToken(guarded.apiBase, 'wrong-token')
    expect(refused.ok).toBe(false)
    expect(refused.message).toContain('API Read Access Token')
    expect(refused.message).not.toContain('wrong-token')
    expect((await checkToken(guarded.apiBase, '')).message).toContain('No token')
    expect((await checkToken(guarded.apiBase, 'bad\ntoken')).message).not.toContain('bad')
  })
})
