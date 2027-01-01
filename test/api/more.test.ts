// Carrying on after the list.
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  onTestFinished,
  test,
} from 'vitest'
import type { View } from '../../src/shared/view.ts'
import { answerAndSend, COMEDY, pick, swiping, until } from '../support/api-night.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { MOVIES } from '../support/movies.ts'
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
})
afterEach(() => {
  server.close()
})

/** Both have a list of one movie. */
async function toList() {
  await pick(alex, sam)
  await answerAndSend(alex, [0])
  await answerAndSend(sam, [0])
}
const ask = (phone: Phone, batch = 1) => phone.act({ type: 'askMore', batch })
const session = async (phone: Phone) => (await phone.view()).session
const ids = (view: View) => view.session?.batch?.movies.map((m) => m.movieId) ?? []

describe('more-batches', () => {
  test('more-batches: Both agree', async () => {
    await toList()
    await ask(alex)
    expect(await session(alex)).toMatchObject({ phase: 'list', askedMore: 'me' })
    expect(await session(sam)).toMatchObject({ phase: 'list', askedMore: 'partner' })
    await ask(sam)
    const second = ids(await swiping(alex, 2))
    expect(ids(await swiping(sam, 2))).toEqual(second)
    expect(await session(alex)).toMatchObject({ askedMore: null })
  })

  test('more-batches: Both ask at once', async () => {
    await toList()
    const replies = await Promise.all([ask(alex), ask(sam)])
    expect(replies.map((r) => r.status)).toEqual([200, 200])
    await swiping(alex, 2)
    expect(server.store.count('batch')).toBe(2)
    // A tap meant for the old list does nothing.
    expect(await ask(alex)).toMatchObject({ status: 409, error: 'not_this_batch' })
    expect(server.store.count('batch')).toBe(2)
  })

  test('more-batches: Cancelled', async () => {
    await toList()
    await ask(alex)
    await alex.act({ type: 'cancelMore', batch: 1 })
    for (const phone of [alex, sam]) {
      expect(await session(phone)).toMatchObject({ phase: 'list', askedMore: null })
    }
  })

  test('more-batches: Declined', async () => {
    await toList()
    await ask(alex)
    await sam.act({ type: 'stay', batch: 1 })
    expect(await session(alex)).toMatchObject({ phase: 'list', askedMore: null, stayNotice: true })
    expect(await session(sam)).toMatchObject({ phase: 'list', askedMore: null, stayNotice: false })
    // Until the next request.
    await ask(sam)
    expect(await session(alex)).toMatchObject({ askedMore: 'partner', stayNotice: false })
  })

  test('keeps the list and marks what the next batch adds', async () => {
    await toList()
    const [first] = (await session(alex))?.list?.entries ?? []
    await ask(alex)
    await ask(sam)
    const second = ids(await swiping(alex, 2))
    await answerAndSend(alex, [2], 2)
    await answerAndSend(sam, [2], 2)
    const list = (await session(sam))?.list
    expect(list?.entries.map((e) => [e.card.movieId, e.isNew])).toEqual([
      [first?.card.movieId, false],
      [second[2], true],
    ])
    expect(list?.nothingNew).toBe(false)
  })

  test('more-batches: Deck runs out', async () => {
    const few = MOVIES.filter((m) => m.genre_ids.includes(COMEDY)).slice(0, 10)
    const small = await startFakeTmdb({ movies: few })
    onTestFinished(() => small.close())
    server.close()
    server = createTestServer({ tmdb: small.apiBase })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await pick(alex, sam, { genres: [COMEDY] }, { genres: [COMEDY] })
    await answerAndSend(alex, [0])
    await answerAndSend(sam, [0])
    await ask(alex)
    await ask(sam)
    const view = await until(alex, (v) => v.session?.phase !== 'preparing')
    expect(view.session).toMatchObject({ phase: 'list', noMoreMovies: true })
    expect(view.session?.list?.entries).toHaveLength(1)
  })

  test('refuses to find more before there is a list', async () => {
    await pick(alex, sam)
    await swiping(alex)
    expect(await ask(alex)).toMatchObject({ status: 409, error: 'no_list' })
    expect((await alex.act({ type: 'backToList' })).status).toBe(409)
  })
})

describe('movie-service', () => {
  test('movie-service: The list stays usable while more are fetched', async () => {
    await toList()
    tmdb.addFault({ path: '/3/', unreachable: true })
    await ask(alex)
    await ask(sam)
    expect(await session(alex)).toMatchObject({ phase: 'preparing', preparing: { fromList: true } })
    await sam.act({ type: 'backToList' })
    for (const phone of [alex, sam]) {
      const now = await session(phone)
      expect(now?.phase).toBe('list')
      expect(now?.list?.entries).toHaveLength(1)
    }
    // The other phone's tap arrives late.
    expect((await alex.act({ type: 'backToList' })).status).toBe(200)
  })
})

test('opens a database made before finding more was possible', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'movie-picker-old-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  const path = join(folder, 'movie-picker.db')
  const old = createTestServer({ database: path, tmdb: tmdb.apiBase })
  old.close()
  const db = new DatabaseSync(path)
  db.exec('ALTER TABLE session DROP COLUMN more_asked_by')
  db.exec('ALTER TABLE session DROP COLUMN stay_notice_for')
  db.close()
  server.close()
  server = createTestServer({ database: path, tmdb: tmdb.apiBase })
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
  await toList()
  expect((await ask(alex)).status).toBe(200)
})
