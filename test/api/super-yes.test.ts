// The one Super Yes each person has in a session.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { Answer } from '../../src/shared/card.ts'
import type { View } from '../../src/shared/view.ts'
import { pick, swiping } from '../support/api-night.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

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
  await swiping(alex)
})
afterEach(() => {
  server.close()
})

const answer = (phone: Phone, position: number, given: Answer, batch = 1) =>
  phone.act({ type: 'answer', batch, position, answer: given })

/** Answers the whole batch, no to everything not given, and sends it. */
async function finish(phone: Phone, given: Record<number, Answer> = {}, batch = 1) {
  await swiping(phone, batch)
  for (let position = 0; position < 10; position++) {
    await answer(phone, position, given[position] ?? 'no', batch)
  }
  await phone.act({ type: 'send', batch })
}

async function nextBatch() {
  await alex.act({ type: 'nextBatch', batch: 1 })
  await sam.act({ type: 'nextBatch', batch: 1 })
  await swiping(alex, 2)
}

const movie = (view: View, position: number) => view.session!.batch!.movies[position]!
const superYes = async (phone: Phone) => (await phone.view()).session?.me.superYes

describe('super-yes', () => {
  test('super-yes: Later batch', async () => {
    const chosen = movie(await alex.view(), 0)
    await finish(alex, { 0: 'super' })
    await finish(sam)
    await nextBatch()
    expect(await superYes(alex)).toEqual({ movieId: chosen.movieId, title: chosen.title })
    expect(await answer(alex, 0, 'super', 2)).toMatchObject({ status: 409, error: 'super_used' })
    expect((await answer(alex, 0, 'yes', 2)).status).toBe(200)
    expect(await superYes(sam)).toBeNull()
  })

  test('super-yes: Undoing a Super Yes', async () => {
    await answer(alex, 0, 'super')
    expect(await superYes(alex)).not.toBeNull()
    await alex.act({ type: 'undo', batch: 1, position: 0 })
    expect(await superYes(alex)).toBeNull()
    await answer(alex, 0, 'no')
    expect((await answer(alex, 1, 'super')).status).toBe(200)
  })

  test('super-yes: Other phone during the batch', async () => {
    const seen: string[] = []
    for (const given of ['yes', 'super'] as const) {
      await answer(alex, 0, given)
      seen.push(JSON.stringify({ ...(await sam.view()), rev: 0 }))
      await alex.act({ type: 'undo', batch: 1, position: 0 })
    }
    expect(seen[1]).toBe(seen[0])
  })

  test('super-yes: Two Super Yeses on different movies', async () => {
    await finish(alex, { 0: 'super' })
    await finish(sam, { 1: 'super' })
    for (const phone of [alex, sam]) {
      expect((await phone.view()).session).toMatchObject({ phase: 'no_match', list: null })
    }
  })

  test('super-yes: A shared yes arrives later', async () => {
    const first = await alex.view()
    await finish(alex, { 0: 'super' })
    await finish(sam, { 1: 'super' })
    await nextBatch()
    const second = await alex.view()
    await finish(alex, { 3: 'yes' }, 2)
    await finish(sam, { 3: 'yes' }, 2)
    const list = async (phone: Phone) =>
      (await phone.view()).session?.list?.entries.map((e) => [e.card.movieId, e.superBy])
    const ids = [movie(second, 3).movieId, movie(first, 0).movieId, movie(first, 1).movieId]
    expect(await list(alex)).toEqual([
      [ids[0], []],
      [ids[1], ['me']],
      [ids[2], ['partner']],
    ])
    expect(await list(sam)).toEqual([
      [ids[0], []],
      [ids[1], ['partner']],
      [ids[2], ['me']],
    ])
  })
})
