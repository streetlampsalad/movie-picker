// Staying under TMDB's limits, with time moved by hand and no network.
import { globSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { TMDB_API_BASE } from '../../src/server/tmdb/check-token.ts'
import { createGateway, TmdbError } from '../../src/server/tmdb/gateway.ts'
import { createFakeClock } from '../support/fake-clock.ts'

const START = Date.UTC(2027, 0, 1)
const flush = () => new Promise<void>((done) => setImmediate(done))

interface Sent {
  at: number
  url: URL
  answer(status?: number, headers?: Record<string, string>): void
  fail(): void
}

/** A gateway whose requests are answered by hand, or at once when `auto` is given. */
function setup(auto?: number) {
  const clock = createFakeClock(START)
  const sent: Sent[] = []
  const gateway = createGateway({
    apiBase: 'http://tmdb.test/3',
    clock,
    random: () => 0,
    fetch: (url, init) =>
      new Promise((done, fail) => {
        const answer = (status = 200, headers: Record<string, string> = {}) => {
          done(new Response(JSON.stringify({ n: sent.length }), { status, headers }))
        }
        sent.push({
          at: clock.now() - START,
          url: new URL(url),
          answer,
          fail: () => fail(new Error('down')),
        })
        init.signal.addEventListener('abort', () => fail(new Error('aborted')))
        if (auto) answer(auto)
      }),
  })
  /** Moves time on in small steps, letting answers arrive in between. */
  const pass = async (ms: number) => {
    await flush()
    for (let done = 0; done < ms; done += 100) {
      clock.advance(Math.min(100, ms - done))
      await flush()
    }
  }
  const get = (
    path: string,
    kind: 'background' | 'interactive' = 'background',
    signal?: AbortSignal,
  ) => gateway.get(path, {}, { kind, signal })
  /** Keeps a promise's outcome to look at later. */
  const watch = (promise: Promise<unknown>) => {
    const seen: { value?: unknown; error?: TmdbError } = {}
    promise.then(
      (value) => (seen.value = value),
      (error: TmdbError) => (seen.error = error),
    )
    return seen
  }
  return { gateway, sent, pass, get, watch }
}

describe('tmdb', () => {
  test('tmdb: Start rate', async () => {
    const { sent, pass, get, watch } = setup(200)
    const all = Array.from({ length: 100 }, (_, i) => watch(get(`/movie/${String(i)}`)))
    await pass(6000)
    expect(all.every((r) => r.value)).toBe(true)
    for (const first of sent) {
      expect(
        sent.filter((s) => s.at >= first.at && s.at < first.at + 1000).length,
      ).toBeLessThanOrEqual(20)
    }
    expect(sent.at(-1)?.at).toBeGreaterThanOrEqual(4000)
  })

  test('tmdb: In progress', async () => {
    const { sent, pass, get, watch } = setup()
    for (let i = 0; i < 10; i++) watch(get(`/movie/${String(i)}`))
    await pass(100)
    expect(sent).toHaveLength(4)
    sent[0]?.answer()
    await pass(100)
    expect(sent).toHaveLength(5)
  })

  test.each(['5', new Date(START + 5000).toUTCString()])(
    'tmdb: Retry-After in seconds or as a date',
    async (after) => {
      const { sent, pass, get, watch } = setup()
      const first = watch(get('/movie/1'))
      await pass(100)
      sent[0]?.answer(429, { 'Retry-After': after })
      await pass(100)
      watch(get('/movie/2'))
      await pass(4700)
      expect(sent).toHaveLength(1)
      await pass(200)
      // The refused request goes first.
      expect(sent.map((s) => s.url.pathname)).toEqual(['/3/movie/1', '/3/movie/1', '/3/movie/2'])
      sent[1]?.answer()
      await pass(100)
      expect(first.value).toBeDefined()
    },
  )

  test('tmdb: Backoff', async () => {
    const { sent, pass, get, watch } = setup()
    watch(get('/movie/1'))
    for (const step of [1000, 2000, 4000, 8000, 8000]) {
      await pass(100)
      const count = sent.length
      sent.at(-1)?.answer(429)
      await pass(step - 100)
      expect(sent).toHaveLength(count)
      await pass(200)
      expect(sent).toHaveLength(count + 1)
    }
    sent.at(-1)?.answer()
    watch(get('/movie/2'))
    await pass(100)
    sent.at(-1)?.answer(429)
    const count = sent.length
    await pass(1200)
    expect(sent).toHaveLength(count + 1)
  })

  test('movie-service: No wait time given', async () => {
    const { sent, pass, get, watch } = setup(429)
    watch(get('/movie/1'))
    await pass(20_000)
    const gaps = sent.slice(1).map((request, i) => request.at - (sent[i]?.at ?? 0))
    expect(gaps.length).toBeGreaterThanOrEqual(4)
    for (let i = 1; i < 4; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1] ?? 0)
  })

  test('tmdb: One burst, one step', async () => {
    const { sent, pass, get, watch } = setup()
    for (let i = 0; i < 4; i++) watch(get(`/movie/${String(i)}`))
    await pass(100)
    for (const request of [...sent]) request.answer(429)
    await pass(1200)
    expect(sent).toHaveLength(8)
    // The next refusal is the second step, not the fifth.
    sent[4]?.answer(429)
    for (const request of sent.slice(5)) request.answer(429)
    await pass(2200)
    expect(sent.length).toBeGreaterThan(8)
  })

  test('tmdb: Same request twice', async () => {
    const { sent, pass, get, watch } = setup()
    const first = watch(get('/movie/1'))
    const second = watch(get('/movie/1'))
    await pass(100)
    expect(sent).toHaveLength(1)
    sent[0]?.answer()
    await pass(100)
    expect(second.value).toEqual(first.value)
    await pass(100)
    watch(get('/movie/1'))
    await pass(100)
    expect(sent).toHaveLength(1)
    const { sent: fresh, pass: later, get: again, watch: see } = setup(200)
    see(again('/movie/1'))
    await later(100)
    await later(24 * 60 * 60 * 1000)
    see(again('/movie/1'))
    await later(100)
    expect(fresh).toHaveLength(2)
  }, 30_000)

  test('tmdb: Interactive during a pause', async () => {
    const { sent, pass, get, watch } = setup()
    const first = watch(get('/search/movie', 'interactive'))
    await pass(100)
    sent[0]?.answer(429, { 'Retry-After': '30' })
    await pass(100)
    expect(first.error).toMatchObject({ kind: 'busy' })
    const second = watch(get('/movie/2', 'interactive'))
    await pass(100)
    expect(second.error).toMatchObject({ kind: 'busy' })
    expect(second.error?.retryAfterMs).toBeGreaterThan(29_000)
    expect(sent).toHaveLength(1)
  })

  test('tmdb: Server errors', async () => {
    const { sent, pass, get, watch } = setup()
    const background = watch(get('/movie/1'))
    const interactive = watch(get('/movie/2', 'interactive'))
    await pass(100)
    sent[0]?.answer(500)
    sent[1]?.fail()
    await pass(100)
    expect(interactive.error).toMatchObject({ kind: 'unreachable' })
    // The queue keeps moving while the first waits to try again.
    watch(get('/movie/3'))
    await pass(100)
    expect(sent.map((s) => s.url.pathname)).toEqual(['/3/movie/1', '/3/movie/2', '/3/movie/3'])
    await pass(1000)
    expect(sent.at(-1)?.url.pathname).toBe('/3/movie/1')
    sent.at(-1)?.answer()
    await pass(100)
    expect(background.value).toBeDefined()
  })

  test('tries again after 10 seconds without an answer', async () => {
    const { sent, pass, get, watch } = setup()
    watch(get('/movie/1'))
    await pass(10_000 + 1200)
    expect(sent).toHaveLength(2)
  })

  test('says when there is no such movie, and does not ask again', async () => {
    const { sent, pass, get, watch } = setup()
    const found = watch(get('/movie/1'))
    await pass(100)
    sent[0]?.answer(404)
    await pass(20_000)
    expect(found.error).toMatchObject({ kind: 'not_found' })
    expect(sent).toHaveLength(1)
  })

  test('skips a backoff wait when asked, but never a pause', async () => {
    const { gateway, sent, pass, get, watch } = setup()
    watch(get('/movie/1'))
    await pass(100)
    sent[0]?.answer(500)
    await pass(100)
    gateway.retryNow()
    await pass(100)
    expect(sent).toHaveLength(2)
    sent[1]?.answer(429, { 'Retry-After': '60' })
    await pass(100)
    gateway.retryNow()
    await pass(1000)
    expect(sent).toHaveLength(2)
  })

  test('drops a request that nobody is waiting for', async () => {
    const { sent, pass, get, watch } = setup()
    const stop = new AbortController()
    const first = Array.from({ length: 4 }, (_, i) => watch(get(`/movie/${String(i)}`)))
    const queued = watch(get('/movie/9', 'background', stop.signal))
    await pass(100)
    stop.abort()
    sent[0]?.answer()
    await pass(100)
    expect(queued.error).toMatchObject({ kind: 'cancelled' })
    expect(first[0]?.value).toBeDefined()
    expect(sent).toHaveLength(4)
  })

  test('tmdb: One way in', () => {
    const { host } = new URL(TMDB_API_BASE)
    const users = globSync('src/**/*.{ts,tsx}').filter((file) =>
      readFileSync(file, 'utf8').includes(host),
    )
    expect(users.length).toBeGreaterThan(0)
    for (const file of users) expect(file.replaceAll('\\', '/')).toMatch(/^src\/server\/tmdb\//)
  })
})
