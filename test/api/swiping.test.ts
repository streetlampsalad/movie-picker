// Preparing a batch and answering it, against the made-up TMDB.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { View } from '../../src/shared/view.ts'
import { createFakeClock } from '../support/fake-clock.ts'
import { startFakeTmdb, type FakeTmdb } from '../support/fake-tmdb.ts'
import { EDGE, MOVIES } from '../support/movies.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

const COMEDY = 35
const THRILLER = 53
const HEIST = 10051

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

const calls = () => tmdb.requests().map((r) => r.path)
const pause = () => new Promise((done) => setTimeout(done, 5))

/** Moves the server's time on in steps, letting the made-up TMDB answer in between. */
async function pass(ms: number) {
  for (let done = 0; done < ms; done += 500) {
    server.clock.advance(500)
    await pause()
  }
}

async function until(test: (view: View) => boolean, phone = alex): Promise<View> {
  let view = await phone.view()
  for (let i = 0; i < 1000 && !test(view); i++) {
    await pause()
    view = await phone.view()
  }
  expect(test(view)).toBe(true)
  return view
}
const swiping = (phone = alex) => until((v) => v.session?.phase === 'swiping', phone)

interface Choice {
  genres?: number[]
  themes?: number[]
}

/** Both join, start and say what they want. Sam's last tap starts the fetch. */
async function pick(a: Choice = { genres: [COMEDY] }, b: Choice = { genres: [THRILLER] }) {
  await alex.start()
  await sam.join()
  await alex.act({ type: 'start' })
  await choose(alex, a)
  await choose(sam, b)
}
async function choose(phone: Phone, { genres = [], themes = [] }: Choice) {
  await phone.act({ type: 'setPicks', genres, themes })
  await phone.act({ type: 'donePicking' })
}

const movies = (view: View) => view.session?.batch?.movies ?? []

async function answerAll(phone: Phone, answers: ('yes' | 'no')[]) {
  for (const [position, answer] of answers.entries()) {
    await phone.act({ type: 'answer', batch: 1, position, answer })
  }
}
const ten = (answer: 'yes' | 'no') => Array.from({ length: 10 }, () => answer)

describe('deck', () => {
  test('deck: Comparing phones', async () => {
    await pick()
    const first = movies(await swiping())
    expect(first).toHaveLength(10)
    expect(movies(await swiping(sam))).toEqual(first)
  })

  test('deck: None left', async () => {
    const empty = await startFakeTmdb({ movies: [] })
    server.close()
    server = createTestServer({ tmdb: empty.apiBase })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await pick()
    for (const phone of [alex, sam]) {
      const view = await until((v) => v.session?.noMoreMovies === true, phone)
      expect(view.session).toMatchObject({ phase: 'picking', batch: null })
      expect(view.session?.me.picksDone).toBe(false)
    }
    await empty.close()
  })

  test('deck: A few left', async () => {
    const six = MOVIES.filter((m) => m.genre_ids.includes(COMEDY)).slice(0, 6)
    const small = await startFakeTmdb({ movies: six })
    server.close()
    server = createTestServer({ tmdb: small.apiBase })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await pick({ genres: [COMEDY] }, { genres: [COMEDY] })
    expect(movies(await swiping())).toHaveLength(6)
    await small.close()
  })

  test('gives each card the facts of its own movie', async () => {
    await pick()
    for (const card of movies(await swiping())) {
      const movie = MOVIES.find((m) => m.id === card.movieId)
      expect(card).toMatchObject({
        title: movie?.title,
        runtime: movie?.runtime,
        posterPath: movie?.poster_path,
        addedByMe: false,
      })
      expect(card.genres.length).toBeGreaterThan(0)
    }
  })

  test('never offers a movie below the floor', async () => {
    await pick({ genres: [18] }, { genres: [18] })
    const ids = movies(await swiping()).map((c) => c.movieId)
    for (const id of [EDGE.adult, EDGE.fewVotes, EDGE.unreleased, EDGE.noPoster]) {
      expect(ids).not.toContain(id)
    }
  })

  test('replaces a movie that TMDB no longer has', async () => {
    await pick()
    const first = movies(await swiping()).map((c) => c.movieId)
    await alex.end()
    tmdb.addFault({ path: `/3/movie/${String(first[0])}`, status: 404 })
    server.close()
    server = createTestServer({ tmdb: tmdb.apiBase })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await pick()
    const second = movies(await swiping()).map((c) => c.movieId)
    expect(second).toHaveLength(10)
    expect(second).not.toContain(first[0])
  })
})

describe('swiping', () => {
  test('swiping: Undo twice', async () => {
    await pick()
    await swiping()
    await answerAll(alex, ['yes', 'no', 'yes'])
    await alex.act({ type: 'undo', batch: 1, position: 2 })
    const view = (await alex.act({ type: 'undo', batch: 1, position: 1 })).view
    expect(view.session?.batch?.answers.slice(0, 3)).toEqual(['yes', null, null])
  })

  test('swiping: After sending', async () => {
    await pick()
    await swiping()
    await answerAll(alex, ten('yes'))
    expect((await alex.act({ type: 'send', batch: 1 })).view.session?.batch?.sent).toBe(true)
    expect((await alex.act({ type: 'send', batch: 1 })).status).toBe(200)
    expect((await alex.act({ type: 'undo', batch: 1, position: 9 })).status).toBe(409)
    expect((await alex.act({ type: 'answer', batch: 1, position: 9, answer: 'no' })).status).toBe(
      409,
    )
  })

  test('takes answers in order, and only for the batch on screen', async () => {
    await pick()
    await swiping()
    expect((await alex.act({ type: 'answer', batch: 1, position: 1, answer: 'yes' })).status).toBe(
      409,
    )
    expect((await alex.act({ type: 'answer', batch: 2, position: 0, answer: 'yes' })).status).toBe(
      409,
    )
    expect((await alex.act({ type: 'undo', batch: 1, position: 0 })).status).toBe(409)
    expect((await alex.act({ type: 'send', batch: 1 })).status).toBe(409)
  })

  test('swiping: Early shared yes', async () => {
    await pick()
    await swiping()
    const before = (await sam.view()).session
    await answerAll(alex, ['yes', 'yes'])
    await answerAll(sam, ['yes', 'yes'])
    const after = (await sam.view()).session
    expect(after?.phase).toBe('swiping')
    expect(after?.list).toBeNull()
    expect(after?.partner).toEqual({ ...before?.partner, answered: 2 })
  })

  test('views: Nothing leaks', async () => {
    await pick({ genres: [COMEDY], themes: [HEIST] }, { genres: [THRILLER] })
    await swiping()
    // Whatever Alex answers, Sam is told only how many.
    const seen: string[] = []
    for (const answers of [ten('yes'), ten('no')]) {
      await answerAll(alex, answers)
      const view = await sam.view()
      seen.push(JSON.stringify({ ...view, rev: 0 }))
      for (let position = 9; position >= 0; position--) {
        await alex.act({ type: 'undo', batch: 1, position })
      }
    }
    expect(seen[0]).toBe(seen[1])
    expect((await sam.view()).session?.me.picks).toEqual({ genres: [THRILLER], themes: [] })
  })

  test('swiping: card facts and details content', async () => {
    await pick()
    const [card] = movies(await swiping())
    const response = await alex.request('GET', `/api/movies/${String(card?.movieId)}`)
    expect(await response.json()).toEqual({
      director: 'A Director',
      cast: ['Actor 1', 'Actor 2', 'Actor 3', 'Actor 4'],
      trailerUrl: `https://www.youtube.com/watch?v=trailer-${String(card?.movieId)}`,
    })
    expect((await (await server.phone('Kim')).request('GET', '/api/movies/1')).status).toBe(409)
    expect((await alex.request('GET', '/api/movies/nonsense')).status).toBe(400)
    expect((await alex.request('GET', '/api/movies/1')).status).toBe(404)
    tmdb.addFault({ path: '/3/movie/100001', status: 429, retryAfter: '30' })
    const busy = await alex.request('GET', '/api/movies/100001')
    expect(busy.status).toBe(503)
    expect(await busy.json()).toMatchObject({ error: 'busy' })
  })

  test('drops everything from TMDB when a session ends, expires or is replaced', async () => {
    const tables = ['pick', 'batch', 'batch_movie', 'vote', 'sent']
    for (const finish of ['end', 'expire', 'replace'] as const) {
      await pick()
      await swiping()
      await answerAll(alex, ten('yes'))
      await alex.act({ type: 'send', batch: 1 })
      for (const table of tables) expect(server.store.count(table)).toBeGreaterThan(0)
      if (finish === 'end') await alex.end()
      if (finish === 'expire') {
        server.clock.advance(12 * 60 * 60 * 1000)
        await alex.view()
      }
      if (finish === 'replace') {
        const kim = await server.phone('Kim')
        await kim.start((await kim.view()).open?.sessionId)
        await kim.end()
      }
      for (const table of tables) expect(server.store.count(table)).toBe(0)
    }
  })
})

describe('movie-service', () => {
  test('movie-service: Told to slow down', async () => {
    tmdb.addFault({ path: '/3/', status: 429, retryAfter: '5', times: 1 })
    await pick()
    await pass(1000)
    const sent = calls().length
    await pass(3000)
    expect(calls()).toHaveLength(sent)
    await pass(2000)
    await swiping()
  })

  test('movie-service: Limited for a few seconds', async () => {
    tmdb.addFault({ path: '/3/', status: 429, retryAfter: '5', times: 1 })
    await pick()
    // The refusal must be in before time moves on, or TMDB's five seconds start late.
    await expect.poll(() => tmdb.requests().map((r) => r.status)).toContain(429)
    await new Promise((done) => setTimeout(done, 100))
    await pass(2500)
    expect((await alex.view()).session?.preparing).toEqual({
      fromList: false,
      delayed: true,
      problem: null,
    })
    await pass(3000)
    expect(movies(await swiping())).toHaveLength(10)
  })

  test('movie-service: Both phones ask at once', async () => {
    await alex.start()
    await sam.join()
    await alex.act({ type: 'start' })
    await alex.act({ type: 'setPicks', genres: [COMEDY], themes: [] })
    await sam.act({ type: 'setPicks', genres: [THRILLER], themes: [] })
    await Promise.all([alex.act({ type: 'donePicking' }), sam.act({ type: 'donePicking' })])
    await swiping()
    const asked = tmdb.requests().map((r) => r.path + JSON.stringify(r.query))
    expect(new Set(asked).size).toBe(asked.length)
  })

  test('movie-service: Tapping try again repeatedly', async () => {
    // Slow enough that the first two searches are still out while the button is tapped.
    tmdb.addFault({ path: '/3/', delayMs: 2000 })
    await pick()
    await expect.poll(calls).toHaveLength(2)
    const sent = calls().length
    for (let i = 0; i < 5; i++) expect((await alex.act({ type: 'retry' })).status).toBe(200)
    await pause()
    expect(calls()).toHaveLength(sent)
    tmdb.reset()
  })

  test('movie-service: Unreachable, then back', async () => {
    tmdb.addFault({ path: '/3/', status: 503 })
    await pick()
    await pass(60_000)
    const down = (await alex.view()).session
    expect(down?.preparing).toMatchObject({ problem: 'unreachable' })
    expect(down?.noMoreMovies).toBe(false)
    tmdb.reset()
    await alex.act({ type: 'retry' })
    await pass(2000)
    const back = await swiping()
    expect(back.session?.me.picks).toEqual({ genres: [COMEDY], themes: [] })
  })

  test('movie-service: Still limited', async () => {
    tmdb.addFault({ path: '/3/', status: 429, retryAfter: '120' })
    await pick()
    await pass(31_000)
    expect((await alex.view()).session?.preparing).toMatchObject({ problem: 'busy' })
    tmdb.reset()
    await alex.act({ type: 'retry' })
    await pass(1000)
    expect(calls()).toEqual([])
    expect((await alex.view()).session?.preparing).toMatchObject({ problem: 'busy' })
  })

  test('movie-service: Half the movies fetched', async () => {
    tmdb.addFault({ path: '/3/movie/', status: 429, retryAfter: '60', times: 1 })
    await pick()
    await pass(5000)
    expect(calls().some((path) => path.startsWith('/3/movie/'))).toBe(true)
    const view = await alex.view()
    expect(view.session).toMatchObject({ phase: 'preparing', batch: null, noMoreMovies: false })
    expect(server.store.count('batch')).toBe(0)
    await pass(60_000)
    expect(movies(await swiping())).toHaveLength(10)
  })

  test('tmdb: Job gives up', async () => {
    tmdb.addFault({ path: '/3/', status: 500 })
    await pick()
    await pass(30_000)
    server.clock.advance(10 * 60 * 1000)
    await pause()
    const sent = calls().length
    await pass(20_000)
    expect(calls()).toHaveLength(sent)
    tmdb.reset()
    await alex.act({ type: 'retry' })
    await swiping()
  })

  test('tmdb: Cancelled work', async () => {
    tmdb.addFault({ path: '/3/', delayMs: 100 })
    await pick()
    await pause()
    await alex.end()
    await new Promise((done) => setTimeout(done, 200))
    const sent = calls().length
    await new Promise((done) => setTimeout(done, 200))
    expect(calls()).toHaveLength(sent)
  })

  test('tmdb: Health check', async () => {
    expect((await alex.request('GET', '/api/health')).status).toBe(200)
    expect(calls()).toEqual([])
  })

  test('picks up a session that was waiting for movies after a restart', async () => {
    const clock = createFakeClock()
    const { mkdtemp, rm } = await import('node:fs/promises')
    const { tmpdir } = await import('node:os')
    const folder = await mkdtemp(`${tmpdir()}/movie-picker-`)
    const database = `${folder}/db`
    server.close()
    server = createTestServer({ database, clock, tmdb: 'http://127.0.0.1:1/3' })
    alex = await server.phone('Alex')
    sam = await server.phone('Sam')
    await pick()
    server.close()
    server = createTestServer({ database, tmdb: tmdb.apiBase })
    alex.moveTo(server.app)
    await swiping()
    await rm(folder, { recursive: true, force: true })
  })
})
