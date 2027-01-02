// The release years the two people want, and what that does to a batch.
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
const COMEDIES = MOVIES.filter((m) => m.genre_ids[0] === COMEDY && m.id < EDGE.noPoster)

let tmdb: FakeTmdb
let server: TestServer
let alex: Phone
let sam: Phone

beforeAll(async () => {
  tmdb = await startFakeTmdb({ movies: [...MOVIES, OLD, LATE_HERE, EARLY_ELSEWHERE] })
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

const years = async (phone: Phone) => (await phone.view()).session?.years

async function range(phone: Phone, from: number | null, to: number | null) {
  await phone.act({ type: 'setYear', end: 'from', year: from })
  return phone.act({ type: 'setYear', end: 'to', year: to })
}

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

describe('year-range', () => {
  test('year-range: Any year to start with', async () => {
    for (const phone of [alex, sam]) expect(await years(phone)).toEqual({ from: null, to: null })
  })

  test('year-range: Ends that would cross', async () => {
    await range(alex, 2000, 2010)
    await sam.act({ type: 'setYear', end: 'from', year: 2015 })
    expect(await years(alex)).toEqual({ from: 2015, to: 2015 })
    await sam.act({ type: 'setYear', end: 'to', year: 1990 })
    expect(await years(alex)).toEqual({ from: 1990, to: 1990 })
  })

  test('year-range: Both ends set', async () => {
    await range(alex, 2000, 2010)
    const batch = released(await comedyNight())
    expect(batch).toHaveLength(10)
    expect(batch.filter((year) => year < 2000 || year > 2010)).toEqual([])
    const asked = tmdb.requests().filter((r) => r.path === '/3/discover/movie')
    expect(asked[0]?.query).toMatchObject({
      'primary_release_date.gte': '2000-01-01',
      'primary_release_date.lte': '2010-12-31',
    })
  })

  test('year-range: One end open', async () => {
    await range(alex, 2000, null)
    const batch = released(await comedyNight())
    expect(batch).toHaveLength(10)
    expect(batch.filter((year) => year < 2000)).toEqual([])
  })

  test('year-range: Recommended movie outside the range', async () => {
    await range(alex, 2000, 2010)
    await like(alex, COMEDIES[0]!, 'like')
    await alex.act({ type: 'donePicking' })
    await choose(sam, { genres: [COMEDY] })
    expect(ids(await swiping(alex))).not.toContain(OLD.id)
  })

  test('year-range: Changed between batches', async () => {
    await range(alex, 2000, 2010)
    await comedyNight()
    await answerAndSend(alex, [])
    await answerAndSend(sam, [])
    await alex.act({ type: 'editPicks' })
    await range(alex, 1980, 1989)
    await alex.act({ type: 'donePicking' })
    await sam.act({ type: 'nextBatch', batch: 1 })
    const batch = released(await swiping(alex, 2))
    expect(batch.length).toBeGreaterThan(0)
    expect(batch.filter((year) => year < 1980 || year > 1989)).toEqual([])
  })

  test('year-range: Wanted movie outside the range', async () => {
    await range(alex, 2000, 2010)
    await like(alex, OLD, 'want')
    await alex.act({ type: 'donePicking' })
    await choose(sam, { genres: [COMEDY] })
    expect(ids(await swiping(alex))).toContain(OLD.id)
  })

  test('year-range: Searching outside the range', async () => {
    await range(alex, 2000, 2010)
    const response = await alex.request('GET', '/api/search?q=From%201965')
    expect(await response.json()).toMatchObject({ results: [{ movieId: OLD.id, year: 1965 }] })
  })

  // TMDB's lists give the Australian release date, which is not the year on the card.
  test('year-range: goes by the first release, not the Australian one', async () => {
    await range(alex, 2000, 2010)
    // Wanting nothing and liking a comedy, so that both odd movies are recommended.
    await like(alex, COMEDIES[0]!, 'like')
    await alex.act({ type: 'donePicking' })
    await choose(sam, { genres: [COMEDY] })
    const batch = ids(await swiping(alex))
    expect(batch).not.toContain(EARLY_ELSEWHERE.id)
    expect(released(await alex.view()).filter((year) => year < 2000 || year > 2010)).toEqual([])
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
    await range(alex, 2000, 2010)
    expect(ids(await comedyNight())).toContain(LATE_HERE.id)
  })

  test('year-range: changes only while that person is still picking', async () => {
    await choose(alex, { genres: [COMEDY] })
    const refused = await range(alex, 2000, 2010)
    expect(refused).toMatchObject({ status: 409, error: 'not_picking' })
    expect((await range(sam, 2000, 2010)).status).toBe(200)
    expect(await years(alex)).toEqual({ from: 2000, to: 2010 })
  })

  test('year-range: refuses a year the app does not offer', async () => {
    const path = `/api/sessions/${(await alex.view()).session?.id ?? ''}/actions`
    for (const body of [
      { end: 'from', year: 1919 },
      { end: 'to', year: 2000.5 },
      { end: 'middle', year: 2000 },
      { end: 'from' },
    ]) {
      const response = await alex.request('POST', path, { type: 'setYear', seq: 9, ...body })
      expect(response.status).toBe(400)
    }
  })
})

test('year-range: opens a database made before years could be chosen', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'movie-picker-old-'))
  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true })
  })
  const path = join(folder, 'movie-picker.db')
  createTestServer({ database: path, tmdb: tmdb.apiBase }).close()
  const db = new DatabaseSync(path)
  db.exec('ALTER TABLE session DROP COLUMN year_from')
  db.exec('ALTER TABLE session DROP COLUMN year_to')
  db.close()
  server.close()
  server = createTestServer({ database: path, tmdb: tmdb.apiBase })
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
  await alex.start()
  await sam.join()
  await alex.act({ type: 'start' })
  expect((await range(alex, 2000, 2010)).status).toBe(200)
  expect(await years(sam)).toEqual({ from: 2000, to: 2010 })
})
