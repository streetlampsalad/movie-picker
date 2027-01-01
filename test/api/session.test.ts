import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { View } from '../../src/shared/view.ts'
import { createTestServer, type Phone, type TestServer } from '../support/phones.ts'

let server: TestServer
let alex: Phone
let sam: Phone

beforeEach(async () => {
  server = createTestServer()
  alex = await server.phone('Alex')
  sam = await server.phone('Sam')
})
afterEach(() => {
  server.close()
})

async function lobby() {
  await alex.start()
  await sam.join()
}

describe('session', () => {
  test('session: Starting a session', async () => {
    expect((await alex.view()).session).toBeNull()
    const { status, view } = await alex.start()
    expect(status).toBe(200)
    expect(view.session).toMatchObject({ phase: 'lobby', batchSize: 10, partner: null })
    expect(view.session?.me.name).toBe('Alex')
  })

  test('session: Starting when one is already open', async () => {
    const first = (await alex.start()).view.session?.id
    const second = await sam.start()
    expect(second.status).toBe(409)
    expect(second.view.session).toBeNull()
    expect(second.view.open).toEqual({ sessionId: first, startedBy: 'Alex', full: false })
    expect((await alex.view()).session?.id).toBe(first)
    expect(server.store.openSession()?.id).toBe(first)
  })

  test('session: Third phone', async () => {
    await lobby()
    const kim = await server.phone('Kim')
    const refused = await kim.join()
    expect(refused.status).toBe(409)
    expect(refused.error).toBe('session_full')
    expect(refused.view.open).toMatchObject({ startedBy: 'Alex', full: true })
  })

  test('session: Third phone replaces the session', async () => {
    await lobby()
    const kim = await server.phone('Kim')
    const old = (await kim.view()).open?.sessionId ?? ''
    const { status, view } = await kim.start(old)
    expect(status).toBe(200)
    expect(view.session?.me.name).toBe('Kim')
    for (const phone of [alex, sam]) {
      const after = await phone.view()
      expect(after.session).toBeNull()
      expect(after.notice).toEqual({ kind: 'replaced', sessionId: old })
    }
    // A late action from an old phone is told that its session is over.
    expect((await alex.act({ type: 'start' })).status).toBe(410)
  })

  test.each(['Alex', 'Sam'])('session: Either person starts', async (who) => {
    await lobby()
    const [first, other] = who === 'Alex' ? [alex, sam] : [sam, alex]
    expect((await first.act({ type: 'start' })).view.session?.phase).toBe('picking')
    expect((await other.view()).session?.phase).toBe('picking')
    // Both tapping at once is no error.
    expect((await other.act({ type: 'start' })).status).toBe(200)
  })

  test('session: Waiting for the second person is not enough to start', async () => {
    await alex.start()
    const refused = await alex.act({ type: 'start' })
    expect(refused.status).toBe(409)
    expect(refused.view.session?.phase).toBe('lobby')
    expect(refused.view.session?.me.lastSeq).toBe(0)
  })

  test('session: Batch size is fixed once started', async () => {
    await lobby()
    expect((await sam.act({ type: 'setBatchSize', size: 20 })).view.session?.batchSize).toBe(20)
    await alex.act({ type: 'start' })
    const late = await sam.act({ type: 'setBatchSize', size: 10 })
    expect(late.status).toBe(409)
    expect(late.view.session?.batchSize).toBe(20)
  })

  test('session: One person starts over', async () => {
    await lobby()
    await alex.act({ type: 'start' })
    expect((await alex.end()).view.session).toBeNull()
    const after = await sam.view()
    expect(after.session).toBeNull()
    expect(after.open).toBeNull()
    expect(after.notice).toBeNull()
    // Both confirming at once is no error.
    expect((await sam.end()).status).toBe(200)
  })

  test('session: Session left overnight', async () => {
    await lobby()
    server.clock.advance(12 * 60 * 60 * 1000 - 1)
    expect((await alex.view()).session).not.toBeNull()
    server.clock.advance(1)
    for (const phone of [alex, sam, await server.phone('Kim')]) {
      const view = await phone.view()
      expect(view.session).toBeNull()
      expect(view.open).toBeNull()
    }
  })

  test('session: App restarted on the computer', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'movie-picker-'))
    const path = join(folder, 'movie-picker.db')
    const before = createTestServer({ database: path })
    const phone = await before.phone('Alex')
    await phone.start()
    const saved = (await phone.act({ type: 'setBatchSize', size: 20 })).view
    before.close()

    // The same phone, with the same cookie, against a new server on the same database.
    const after = createTestServer({ database: path })
    phone.moveTo(after.app)
    expect(await phone.view()).toEqual(saved)
    after.close()
    await rm(folder, { recursive: true, force: true })
  })
})

describe('identity and requests', () => {
  test('gives each browser a device cookie that only the server can read', async () => {
    const response = await server.app.request('http://movie.test/api/view')
    const cookie = response.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/^device=[A-Za-z0-9_-]{22};/)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Max-Age=31536000')
    expect(cookie).not.toContain('Secure')
  })

  test('views: Another web page cannot act', async () => {
    const attempts: Record<string, string>[] = [
      { origin: 'http://evil.test' },
      { origin: 'null' },
      { 'content-type': 'text/plain' },
    ]
    for (const headers of attempts) {
      const response = await alex.request('POST', '/api/sessions', { name: 'Alex' }, headers)
      expect(response.status).toBe(403)
    }
    expect((await alex.view()).session).toBeNull()
  })

  test('refuses a name or action that is not in the right shape', async () => {
    for (const body of [{}, { name: '' }, { name: '   ' }, { name: 'x'.repeat(21) }, 'Alex']) {
      expect((await alex.request('POST', '/api/sessions', body)).status).toBe(400)
    }
    await alex.start()
    const id = (await alex.view()).session?.id ?? ''
    for (const body of [
      { type: 'start' },
      { type: 'nonsense', seq: 1 },
      { type: 'setBatchSize', size: 15, seq: 1 },
    ]) {
      expect((await alex.request('POST', `/api/sessions/${id}/actions`, body)).status).toBe(400)
    }
  })

  test('optimistic: Duplicate delivery', async () => {
    await lobby()
    await alex.act({ type: 'setBatchSize', size: 20 }, 1)
    await sam.act({ type: 'setBatchSize', size: 10 })
    const repeat = await alex.act({ type: 'setBatchSize', size: 20 }, 1)
    expect(repeat.status).toBe(200)
    expect(repeat.view.session?.batchSize).toBe(10)
  })

  test('tells only a participant about the session', async () => {
    await alex.start()
    const stranger = await server.phone('Kim')
    const id = (await stranger.view()).open?.sessionId ?? ''
    expect((await stranger.request('DELETE', `/api/sessions/${id}`)).status).toBe(409)
    expect(
      (await stranger.request('POST', `/api/sessions/${id}/actions`, { type: 'start', seq: 1 }))
        .status,
    ).toBe(409)
  })

  test('says where the posters are', async () => {
    expect(await (await alex.request('GET', '/api/config')).json()).toEqual({
      imageBase: 'http://images.test',
    })
  })
})

describe('event stream', () => {
  /** Reads the next event of one kind from a phone's stream. */
  function reader(response: Response) {
    const stream = response.body!.pipeThrough(new TextDecoderStream()).getReader()
    let buffered = ''
    return async (event: string): Promise<string> => {
      for (;;) {
        const end = buffered.indexOf('\n\n')
        if (end < 0) {
          const { value, done } = await stream.read()
          if (done) throw new Error('The stream closed')
          buffered += value
          continue
        }
        const block = buffered.slice(0, end)
        buffered = buffered.slice(end + 2)
        if (block.startsWith(`event: ${event}\n`)) {
          return block.slice(block.indexOf('data: ') + 'data: '.length)
        }
      }
    }
  }

  test('sends the view on connecting, again when it changes, and a ping every 10 seconds', async () => {
    const next = reader(await sam.request('GET', '/api/events'))
    const first = JSON.parse(await next('view')) as View
    expect(first.session).toBeNull()
    await alex.start()
    const second = JSON.parse(await next('view')) as View
    expect(second.open?.startedBy).toBe('Alex')
    expect(second.rev).toBeGreaterThan(first.rev)
    server.clock.advance(10_000)
    expect(await next('ping')).toBeDefined()
  })
})
