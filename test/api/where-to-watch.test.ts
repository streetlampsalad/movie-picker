// Where a listed movie can be watched, against the made-up TMDB.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { pick, swiping } from '../support/api-night.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { MOVIES } from '../support/movies.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

const USUAL = 100000
const NOWHERE = 100001
const GONE = 1

const movies = MOVIES.map((m) => (m.id === NOWHERE ? { ...m, watch: {} } : m))

let tmdb: FakeTmdb
let server: TestServer
let alex: Phone
let sam: Phone

beforeAll(async () => {
  tmdb = await startFakeTmdb({ movies })
})
afterAll(() => tmdb.close())

beforeEach(async () => {
  tmdb.reset()
  server = createTestServer({ tmdb: tmdb.apiBase })
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
  await alex.start()
})
afterEach(() => {
  server.close()
})

const watch = (id: number | string, phone = alex) =>
  phone.request('GET', `/api/movies/${String(id)}/watch`)
const names = (services: { name: string }[]) => services.map((s) => s.name)
const asked = () => tmdb.requests().filter((r) => r.path.endsWith('/watch/providers'))

describe('where-to-watch', () => {
  test('where-to-watch: Streaming and rental', async () => {
    const body = (await (await watch(USUAL)).json()) as Record<string, { name: string }[]>
    expect(names(body.stream ?? [])).toEqual(['Fakeflix', 'Free Telly'])
    expect(names(body.rentOrBuy ?? [])).toEqual(['Corner Video', 'Film Shop'])
    expect(body.stream?.[0]).toEqual({ name: 'Fakeflix', logoPath: '/logo-1.jpg' })
    expect(body.link).toBe('https://www.themoviedb.org/movie/100000/watch?locale=AU')
  })

  test('where-to-watch: Listed nowhere', async () => {
    const response = await watch(NOWHERE)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ stream: [], rentOrBuy: [] })
  })

  test('where-to-watch: Could not be fetched', async () => {
    tmdb.addFault({ path: '/3/movie/', status: 500 })
    const response = await watch(USUAL)
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ error: 'unreachable' })
  })

  test('where-to-watch: Preparing a batch', async () => {
    await pick(alex, sam)
    await swiping(alex)
    expect(tmdb.requests().length).toBeGreaterThan(0)
    expect(asked()).toEqual([])
  })

  test('where-to-watch: only someone in the session can ask, and only about a movie', async () => {
    expect((await watch(USUAL, await server.phone('Kim'))).status).toBe(409)
    expect((await watch('nonsense')).status).toBe(400)
    expect((await watch(GONE)).status).toBe(404)
  })
})
