// What happens when a batch ends.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { View } from '../../src/shared/view.ts'
import { answerAndSend, answerBatch, COMEDY, pick, swiping, until } from '../support/api-night.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { MOVIES } from '../support/movies.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

const HORROR = 27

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
  await pick(alex, sam)
})
afterEach(() => {
  server.close()
})

const ids = (view: View) => view.session?.batch?.movies.map((m) => m.movieId) ?? []

/** A batch with nothing in common: Alex likes the first movie and Sam the second. */
async function noMatch() {
  await answerAndSend(alex, [0])
  await answerAndSend(sam, [1])
}

describe('results', () => {
  test('results: No shared yes', async () => {
    await noMatch()
    for (const phone of [alex, sam]) {
      const view = await phone.view()
      expect(view.session).toMatchObject({ phase: 'no_match', list: null })
      expect(view.session?.me.nextReady).toBe(false)
    }
    // Only their own answers are there.
    expect((await alex.view()).session?.batch?.answers[1]).toBe('no')
    expect((await sam.view()).session?.batch?.answers[1]).toBe('yes')
  })

  test('results: Both ready for the next batch', async () => {
    await noMatch()
    await alex.act({ type: 'nextBatch', batch: 1 })
    expect((await alex.view()).session).toMatchObject({
      phase: 'no_match',
      me: { nextReady: true },
    })
    expect((await sam.view()).session?.partner?.nextReady).toBe(true)
    await sam.act({ type: 'nextBatch', batch: 1 })
    const second = ids(await swiping(alex, 2))
    expect(second).toHaveLength(10)
    expect(ids(await swiping(sam, 2))).toEqual(second)
  })

  test('results: One person changes picks', async () => {
    await noMatch()
    await alex.act({ type: 'nextBatch', batch: 1 })
    await sam.act({ type: 'editPicks' })
    expect((await sam.view()).session?.me).toMatchObject({ picksDone: false, nextReady: false })
    expect((await alex.view()).session?.partner?.picksDone).toBe(false)
    await sam.act({ type: 'setPicks', genres: [HORROR], themes: [] })
    expect((await alex.view()).session?.phase).toBe('no_match')
    await sam.act({ type: 'donePicking' })
    const batch = (await swiping(alex, 2)).session?.batch
    const genres = batch?.movies.map((m) => m.genres) ?? []
    expect(genres.some((g) => g.includes('Horror'))).toBe(true)
    expect(genres.every((g) => g.includes('Horror') || g.includes('Comedy'))).toBe(true)
  })

  test('shows both the same list once both have sent', async () => {
    const shown = ids(await swiping(alex))
    await answerAndSend(alex, [0, 2])
    expect((await alex.view()).session).toMatchObject({ phase: 'swiping', list: null })
    await answerAndSend(sam, [2])
    for (const phone of [alex, sam]) {
      const { session } = await phone.view()
      expect(session?.phase).toBe('list')
      expect(session?.list?.entries.map((e) => e.card.movieId)).toEqual([shown[2]])
      expect(session?.list?.nothingNew).toBe(false)
    }
  })

  test('refuses the next batch once there is a list', async () => {
    await answerAndSend(alex, 'all')
    await answerAndSend(sam, 'all')
    const reply = await alex.act({ type: 'nextBatch', batch: 1 })
    expect(reply).toMatchObject({ status: 409, error: 'not_between_batches' })
  })

  test('accepts a second tap that arrives after the next batch has started', async () => {
    await noMatch()
    await alex.act({ type: 'nextBatch', batch: 1 })
    await sam.act({ type: 'nextBatch', batch: 1 })
    expect((await alex.act({ type: 'nextBatch', batch: 1 })).status).toBe(200)
    await swiping(alex, 2)
    const late = await alex.act({ type: 'nextBatch', batch: 1 })
    expect(late).toMatchObject({ status: 409, error: 'not_this_batch' })
  })

  test('goes back to picking, and says why, when a next batch finds nothing', async () => {
    // Ten movies in all, which the first batch uses up.
    const few = MOVIES.filter((m) => m.genre_ids.includes(COMEDY)).slice(0, 10)
    const small = await startFakeTmdb({ movies: few })
    server.close()
    server = createTestServer({ tmdb: small.apiBase })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await pick(alex, sam, { genres: [COMEDY] }, { genres: [COMEDY] })
    await noMatch()
    await alex.act({ type: 'nextBatch', batch: 1 })
    await sam.act({ type: 'nextBatch', batch: 1 })
    const view = await until(alex, (v) => v.session?.phase !== 'preparing')
    expect(view.session).toMatchObject({ phase: 'picking', noMoreMovies: true, batch: null })
    expect(view.session?.me).toMatchObject({ picksDone: false, nextReady: false })
    await small.close()
  })
})

describe('deck', () => {
  test('deck: Second batch', async () => {
    const first = ids(await swiping(alex))
    await noMatch()
    await alex.act({ type: 'nextBatch', batch: 1 })
    await sam.act({ type: 'nextBatch', batch: 1 })
    const second = ids(await swiping(alex, 2))
    expect(second.filter((id) => first.includes(id))).toEqual([])
  })
})

describe('movie-service', () => {
  test('movie-service: TMDB goes down mid batch', async () => {
    await answerBatch(alex, 'all')
    tmdb.addFault({ path: '/3/', unreachable: true })
    await alex.act({ type: 'send', batch: 1 })
    await answerAndSend(sam, [0])
    expect((await alex.view()).session?.list?.entries).toHaveLength(1)
  })
})
