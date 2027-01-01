// Naming movies while picking: searching, tagging and what it does to the batch.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { View } from '../../src/shared/view.ts'
import { answerAndSend, swiping, until } from '../support/api-night.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { EDGE, MOVIES } from '../support/movies.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

const COMEDY = 35
const THRILLER = 53

let tmdb: FakeTmdb
let server: TestServer
let alex: Phone
let sam: Phone

beforeAll(async () => {
  tmdb = await startFakeTmdb()
})
afterAll(() => tmdb.close())

beforeEach(async () => {
  tmdb.reset()
  server = createTestServer({ tmdb: tmdb.apiBase })
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
  await alex.start()
  await sam.join()
  await alex.act({ type: 'start' })
})
afterEach(() => {
  server.close()
})

/** Comedies the fake TMDB has, by id. */
const COMEDIES = MOVIES.filter((m) => m.genre_ids[0] === COMEDY && m.id < EDGE.noPoster).map(
  (m) => m.id,
)
const comedy = (n: number) => COMEDIES[n]!

const add = (phone: Phone, movieId: number, tag: 'want' | 'like' | null = 'want') =>
  phone.act({
    type: 'setMovie',
    movieId,
    tag,
    title: MOVIES.find((m) => m.id === movieId)?.title ?? 'A movie',
    genreIds: [COMEDY],
  })

async function choose(phone: Phone, genres: number[]) {
  await phone.act({ type: 'setPicks', genres, themes: [] })
  return phone.act({ type: 'donePicking' })
}

const added = async (phone: Phone) =>
  (await phone.view()).session?.me.added.map((m) => [m.movieId, m.tag])
const ids = (view: View) => view.session?.batch?.movies.map((m) => m.movieId) ?? []
const search = (phone: Phone, text: string) =>
  phone.request('GET', `/api/search?q=${encodeURIComponent(text)}`)

describe('movie-search', () => {
  test('gives up to ten results with what a row needs', async () => {
    const response = await search(alex, 'the twin')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      results: expect.arrayContaining([
        expect.objectContaining({ movieId: EDGE.sameTitle, title: 'The Twin', year: 2019 }),
        expect.objectContaining({ movieId: EDGE.sameTitleOlder, title: 'The Twin', year: 1984 }),
      ]) as unknown,
    })
    const many = (await (await search(alex, 'a')).json()) as { error?: string }
    expect(many.error).toBe('bad_request')
    const broad = (await (await search(alex, 'co')).json()) as { results: unknown[] }
    expect(broad.results).toHaveLength(10)
  })

  test('searches only for someone in the session', async () => {
    const kim = await server.phone('Kim')
    expect((await search(kim, 'twin')).status).toBe(409)
  })

  test('movie-search: Movies only', async () => {
    await add(alex, comedy(0), 'like')
    expect((await alex.act({ type: 'donePicking' })).status).toBe(200)
    expect((await alex.view()).session?.me.picksDone).toBe(true)
    await add(sam, comedy(1), 'like')
    await sam.act({ type: 'donePicking' })
    expect(ids(await swiping(alex)).length).toBeGreaterThan(0)
  })

  test('movie-search: Search limited', async () => {
    await add(alex, comedy(0))
    tmdb.addFault({ path: '/3/search', status: 429, retryAfter: '5', times: 1 })
    const response = await search(alex, 'twin')
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({
      error: 'busy',
      retryAfterMs: expect.any(Number) as number,
    })
    expect(await added(alex)).toEqual([[comedy(0), 'want']])
    server.clock.advance(5000)
    expect((await search(alex, 'twin')).status).toBe(200)
  })

  test('movie-search: Changing a tag', async () => {
    await add(alex, comedy(0), 'want')
    await add(alex, comedy(1), 'want')
    await add(alex, comedy(0), 'like')
    expect(await added(alex)).toEqual([
      [comedy(0), 'like'],
      [comedy(1), 'want'],
    ])
    await add(alex, comedy(0), null)
    expect(await added(alex)).toEqual([[comedy(1), 'want']])
  })

  test('movie-search: A sixth', async () => {
    for (let n = 0; n < 5; n++) await add(alex, comedy(n))
    expect(await add(alex, comedy(5))).toMatchObject({ status: 409, error: 'want_limit' })
    expect((await add(alex, comedy(5), 'like')).status).toBe(200)
    expect((await add(alex, comedy(4), 'want')).status).toBe(200)
  })

  test('movie-search: Marked for the adder only', async () => {
    await add(alex, comedy(0))
    await choose(alex, [COMEDY])
    await choose(sam, [THRILLER])
    const mine = (await swiping(alex)).session?.batch?.movies ?? []
    const theirs = (await swiping(sam)).session?.batch?.movies ?? []
    const at = mine.findIndex((m) => m.movieId === comedy(0))
    expect(mine[at]?.addedByMe).toBe(true)
    expect(theirs[at]).toMatchObject({ movieId: comedy(0), addedByMe: false })
    expect(mine.filter((m) => m.addedByMe)).toHaveLength(1)
    // Wanting it is not an answer to it.
    for (const phone of [alex, sam]) {
      expect((await phone.act({ type: 'send', batch: 1 })).error).toBe('not_finished')
    }
  })

  test('movie-search: Picks changed after the first batch', async () => {
    await choose(alex, [COMEDY])
    await choose(sam, [THRILLER])
    const first = ids(await swiping(alex))
    await answerAndSend(alex, [0])
    await answerAndSend(sam, [1])
    await alex.act({ type: 'editPicks' })
    const later = COMEDIES.find((id) => !first.includes(id))!
    await add(alex, later)
    await alex.act({ type: 'donePicking' })
    await sam.act({ type: 'nextBatch', batch: 1 })
    expect(ids(await swiping(alex, 2))).toContain(later)
  })

  test('tells the other phone nothing about added movies', async () => {
    const before = await sam.view()
    await add(alex, comedy(0))
    const after = await sam.view()
    expect({ ...after, rev: 0 }).toEqual({ ...before, rev: 0 })
    await alex.end()
    expect(server.store.count('added_movie')).toBe(0)
  })

  test('says a batch has nothing left rather than fail when an added movie is gone', async () => {
    await add(alex, 123456789)
    await alex.act({ type: 'donePicking' })
    await add(sam, 123456788)
    await sam.act({ type: 'donePicking' })
    const view = await until(alex, (v) => v.session?.phase !== 'preparing')
    expect(view.session).toMatchObject({ phase: 'picking', noMoreMovies: true })
  })
})
