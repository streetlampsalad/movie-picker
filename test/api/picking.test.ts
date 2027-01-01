import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

let server: TestServer
let alex: Phone
let sam: Phone

beforeEach(async () => {
  server = createTestServer()
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
  await alex.start()
  await sam.join()
  await alex.act({ type: 'start' })
})
afterEach(() => {
  server.close()
})

const COMEDY = 35
const HEIST = 10051

describe('picking', () => {
  test('picking: Nothing picked', async () => {
    const refused = await alex.act({ type: 'donePicking' })
    expect(refused.status).toBe(409)
    expect(refused.view.session?.me.picksDone).toBe(false)
  })

  test('picking: Both finish', async () => {
    await alex.act({ type: 'setPicks', genres: [COMEDY], themes: [] })
    const first = await alex.act({ type: 'donePicking' })
    expect(first.view.session).toMatchObject({ phase: 'picking', me: { picksDone: true } })
    // Done twice is no error.
    expect((await alex.act({ type: 'donePicking' })).status).toBe(200)
    await sam.act({ type: 'setPicks', genres: [], themes: [HEIST] })
    expect((await sam.act({ type: 'donePicking' })).view.session?.phase).toBe('preparing')
    expect((await alex.view()).session?.phase).toBe('preparing')
    // Too late to change now.
    expect((await alex.act({ type: 'editPicks' })).status).toBe(409)
  })

  test('picking: Picks stay private', async () => {
    await alex.act({ type: 'setPicks', genres: [COMEDY], themes: [HEIST] })
    await alex.act({ type: 'donePicking' })
    const seen = (await sam.view()).session
    expect(seen?.partner).toEqual({
      name: 'Alex',
      picksDone: true,
      nextReady: false,
      answered: 0,
      sent: false,
    })
    expect(seen?.me.picks).toEqual({ genres: [], themes: [] })
    expect(JSON.stringify(seen)).not.toContain(String(HEIST))
  })

  test('keeps the whole set of picks, and lets them change until both are done', async () => {
    await alex.act({ type: 'setPicks', genres: [COMEDY, 18], themes: [HEIST] })
    await alex.act({ type: 'setPicks', genres: [18], themes: [] })
    expect((await alex.view()).session?.me.picks).toEqual({ genres: [18], themes: [] })
    await alex.act({ type: 'donePicking' })
    // Finished picks change only after saying so.
    expect((await alex.act({ type: 'setPicks', genres: [COMEDY], themes: [] })).status).toBe(409)
    expect((await alex.act({ type: 'editPicks' })).view.session?.me.picksDone).toBe(false)
    expect((await alex.act({ type: 'setPicks', genres: [COMEDY], themes: [] })).status).toBe(200)
  })

  test('refuses a genre or theme the app does not offer', async () => {
    for (const body of [
      { genres: [1], themes: [] },
      { genres: [], themes: [35] },
      { genres: [COMEDY, COMEDY], themes: [] },
    ]) {
      const response = await alex.request(
        'POST',
        `/api/sessions/${(await alex.view()).session?.id ?? ''}/actions`,
        { type: 'setPicks', seq: 9, ...body },
      )
      expect(response.status).toBe(400)
    }
  })
})
