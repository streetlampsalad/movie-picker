// The decades the two people want, and what that does to a batch.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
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
import type { Decade } from '../../src/shared/decades.ts'
import type { View } from '../../src/shared/view.ts'
import { answerAndSend, choose, COMEDY, swiping } from '../support/api-night.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { EDGE, MOVIES, type FakeMovie } from '../support/movies.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

/** A comedy older than any other, and popular enough to lead every list it is in. */
const OLD: FakeMovie = {
  ...MOVIES.find((m) => m.id === EDGE.sameTitleOlder)!,
  id: 950000,
  title: 'From 1965',
  genre_ids: [COMEDY],
  release_date: '1965-06-01',
  popularity: 1_000_000,
}
/** First released inside 2000 to 2010, and in Australia long after. */
const LATE_HERE: FakeMovie = {
  ...OLD,
  id: 950001,
  title: 'Slow To Arrive',
  release_date: '2005-06-01',
  au_release_date: '2021-06-01',
}
/** First released before 2000, and in Australia inside 2000 to 2010. */
const EARLY_ELSEWHERE: FakeMovie = {
  ...OLD,
  id: 950002,
  title: 'Made In 1999',
  release_date: '1999-12-01',
  au_release_date: '2000-01-01',
}
/** Comedies from before 1950, which the made-up library otherwise lacks. */
const ANCIENT: FakeMovie[] = Array.from({ length: 12 }, (_, i) => ({
  ...OLD,
  id: 960000 + i,
  title: `Long Ago ${String(i)}`,
  release_date: `${String(1930 + i)}-06-01`,
  popularity: 1,
}))
const COMEDIES = MOVIES.filter((m) => m.genre_ids[0] === COMEDY && m.id < EDGE.noPoster)

let tmdb: FakeTmdb
let server: TestServer
let alex: Phone
let sam: Phone

beforeAll(async () => {
  tmdb = await startFakeTmdb({ movies: [...MOVIES, OLD, LATE_HERE, EARLY_ELSEWHERE, ...ANCIENT] })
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

const chosen = async (phone: Phone) => (await phone.view()).session?.decades

const turn = (phone: Phone, decade: Decade, on = true) =>
  phone.act({ type: 'setDecade', decade, on })

const like = (phone: Phone, movie: FakeMovie, tag: 'want' | 'like') =>
  phone.act({
    type: 'setMovie',
    movieId: movie.id,
    tag,
    title: movie.title,
    genreIds: movie.genre_ids,
  })

const cards = (view: View) => view.session?.batch?.movies ?? []
const released = (view: View) => cards(view).map((m) => m.year!)
const ids = (view: View) => cards(view).map((m) => m.movieId)

/** Both pick comedy, and the first batch arrives. */
async function comedyNight() {
  await choose(alex, { genres: [COMEDY] })
  await choose(sam, { genres: [COMEDY] })
  return swiping(alex)
}

const outside = (view: View, ...starts: number[]) =>
  released(view).filter((year) => !starts.some((start) => year >= start && year < start + 10))

describe('year-range', () => {
  test('year-range: Any year to start with', async () => {
    for (const phone of [alex, sam]) expect(await chosen(phone)).toEqual([])
  })

  test('year-range: Turned off again', async () => {
    await turn(alex, 1990)
    await turn(sam, 1990, false)
    expect(await chosen(alex)).toEqual([])
    const batch = await comedyNight()
    expect(cards(batch)).toHaveLength(10)
    const asked = tmdb.requests().filter((r) => r.path === '/3/discover/movie')
    expect(asked[0]?.query['primary_release_date.gte']).toBeUndefined()
  })

  test('year-range: Both tap at once', async () => {
    // Neither phone has looked since the other's tap.
    await turn(alex, 1990)
    await turn(sam, 2000)
    for (const phone of [alex, sam]) expect(await chosen(phone)).toEqual([2000, 1990])
  })

  test('year-range: One decade', async () => {
    await turn(alex, 1990)
    const batch = await comedyNight()
    expect(cards(batch)).toHaveLength(10)
    expect(outside(batch, 1990)).toEqual([])
  })

  test('year-range: Decades apart', async () => {
    await turn(alex, 2010)
    await turn(alex, 1980)
    const batch = await comedyNight()
    expect(cards(batch)).toHaveLength(10)
    expect(outside(batch, 1980, 2010)).toEqual([])
    // One stretch of dates at a time, so nothing between them is asked for.
    const asked = tmdb.requests().filter((r) => r.path === '/3/discover/movie')
    const spans = asked.map(
      (r) =>
        `${r.query['primary_release_date.gte'] ?? ''} ${r.query['primary_release_date.lte'] ?? ''}`,
    )
    expect([...new Set(spans)].sort()).toEqual(['1980-01-01 1989-12-31', '2010-01-01 2019-12-31'])
  })

  test('year-range: Older movies', async () => {
    await turn(alex, 'older')
    const batch = released(await comedyNight())
    expect(batch).toHaveLength(10)
    expect(batch.filter((year) => year >= 1950)).toEqual([])
  })

  test('year-range: Recommended movie outside the range', async () => {
    await turn(alex, 2000)
    await like(alex, COMEDIES[0]!, 'like')
    await alex.act({ type: 'donePicking' })
    await choose(sam, { genres: [COMEDY] })
    expect(ids(await swiping(alex))).not.toContain(OLD.id)
  })

  test('year-range: Changed between batches', async () => {
    await turn(alex, 2000)
    await comedyNight()
    await answerAndSend(alex, [])
    await answerAndSend(sam, [])
    await alex.act({ type: 'editPicks' })
    await turn(alex, 2000, false)
    await turn(alex, 1980)
    await alex.act({ type: 'donePicking' })
    await sam.act({ type: 'nextBatch', batch: 1 })
    const batch = await swiping(alex, 2)
    expect(cards(batch).length).toBeGreaterThan(0)
    expect(outside(batch, 1980)).toEqual([])
  })

  test('year-range: Wanted movie outside the range', async () => {
    await turn(alex, 2000)
    await like(alex, OLD, 'want')
    await alex.act({ type: 'donePicking' })
    await choose(sam, { genres: [COMEDY] })
    expect(ids(await swiping(alex))).toContain(OLD.id)
  })

  test('year-range: Searching outside the range', async () => {
    await turn(alex, 2000)
    const response = await alex.request('GET', '/api/search?q=From%201965')
    expect(await response.json()).toMatchObject({ results: [{ movieId: OLD.id, year: 1965 }] })
  })

  // TMDB's lists give the Australian release date, which is not the year on the card.
  test('year-range: goes by the first release, not the Australian one', async () => {
    await turn(alex, 2000)
    // Wanting nothing and liking a comedy, so that both odd movies are recommended.
    await like(alex, COMEDIES[0]!, 'like')
    await alex.act({ type: 'donePicking' })
    await choose(sam, { genres: [COMEDY] })
    const batch = ids(await swiping(alex))
    expect(batch).not.toContain(EARLY_ELSEWHERE.id)
    expect(released(await alex.view()).filter((year) => year < 2000 || year > 2009)).toEqual([])
  })

  test('year-range: keeps a movie that reached Australia after the range', async () => {
    // A library of nine comedies and this one, so that all ten are in the batch.
    const few = await startFakeTmdb({
      movies: [...COMEDIES.filter((m) => m.release_date.startsWith('200')).slice(0, 9), LATE_HERE],
    })
    onTestFinished(() => few.close())
    server.close()
    server = createTestServer({ tmdb: few.apiBase })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await alex.start()
    await sam.join()
    await alex.act({ type: 'start' })
    await turn(alex, 2000)
    expect(ids(await comedyNight())).toContain(LATE_HERE.id)
  })

  test('year-range: changes only while that person is still picking', async () => {
    await choose(alex, { genres: [COMEDY] })
    const refused = await turn(alex, 2000)
    expect(refused).toMatchObject({ status: 409, error: 'not_picking' })
    expect((await turn(sam, 2000)).status).toBe(200)
    expect(await chosen(alex)).toEqual([2000])
  })

  test('year-range: refuses a decade the app does not offer', async () => {
    const path = `/api/sessions/${(await alex.view()).session?.id ?? ''}/actions`
    for (const body of [
      { decade: 1940, on: true },
      { decade: 1995, on: true },
      { decade: '1990', on: true },
      { decade: 1990 },
    ]) {
      const response = await alex.request('POST', path, { type: 'setDecade', seq: 9, ...body })
      expect(response.status).toBe(400)
    }
  })
})

test('year-range: opens a database made before decades could be chosen', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'movie-picker-old-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  const path = join(folder, 'movie-picker.db')
  createTestServer({ database: path, tmdb: tmdb.apiBase }).close()
  const db = new DatabaseSync(path)
  // As the version with a first and last year left it.
  db.exec('ALTER TABLE session DROP COLUMN decades')
  db.exec('ALTER TABLE session ADD COLUMN year_from INTEGER')
  db.exec('ALTER TABLE session ADD COLUMN year_to INTEGER')
  db.close()
  server.close()
  server = createTestServer({ database: path, tmdb: tmdb.apiBase })
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
  await alex.start()
  await sam.join()
  await alex.act({ type: 'start' })
  expect((await turn(alex, 2000)).status).toBe(200)
  expect(await chosen(sam)).toEqual([2000])
})
