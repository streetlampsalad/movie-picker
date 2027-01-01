// Phones that talk to the server in the same process, with no network: each keeps its own cookie.
import type { Hono } from 'hono'
import { createApp } from '../../src/server/http/app.ts'
import { openStore, type Store } from '../../src/server/store/store.ts'
import type { ActionBody } from '../../src/shared/actions.ts'
import type { View } from '../../src/shared/view.ts'
import { createFakeClock, type FakeClock } from './fake-clock.ts'

export interface Reply {
  status: number
  view: View
  error?: string
}

export interface Phone {
  name: string
  request(
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<Response>
  view(): Promise<View>
  /** Talks to another server from now on, as after a restart. */
  moveTo(app: Hono): void
  start(replace?: string): Promise<Reply>
  join(sessionId?: string): Promise<Reply>
  end(): Promise<Reply>
  /** Sends an action with the next `seq`, or the one given. */
  act(action: ActionBody, seq?: number): Promise<Reply>
}

const HOST = 'movie.test'

export function createPhone(app: Hono, name: string): Phone {
  let cookie = ''
  let seq = 0
  let session = ''

  async function request(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) {
    const response = await app.request(`http://${HOST}${path}`, {
      method,
      headers: {
        host: HOST,
        ...(cookie && { cookie }),
        ...(method !== 'GET' && {
          origin: `http://${HOST}`,
          'content-type': 'application/json',
        }),
        ...headers,
      },
      ...(method !== 'GET' && { body: JSON.stringify(body ?? {}) }),
    })
    const set = response.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0] ?? ''
    return response
  }

  async function view() {
    const found = (await (await request('GET', '/api/view')).json()) as View
    session = found.session?.id ?? session
    return found
  }

  async function reply(response: Response): Promise<Reply> {
    const body = (await response.json()) as { view: View; error?: string }
    session = body.view.session?.id ?? session
    return { status: response.status, view: body.view, error: body.error }
  }

  return {
    name,
    request,
    view,
    moveTo(next) {
      app = next
    },
    start: async (replace) =>
      reply(await request('POST', '/api/sessions', { name, ...(replace && { replace }) })),
    async join(sessionId) {
      const id = sessionId ?? (await view()).open?.sessionId ?? session
      return reply(await request('POST', `/api/sessions/${id}/join`, { name }))
    },
    end: async () => reply(await request('DELETE', `/api/sessions/${session}`)),
    async act(action, given) {
      seq = given ?? seq + 1
      return reply(await request('POST', `/api/sessions/${session}/actions`, { ...action, seq }))
    },
  }
}

export interface TestServer {
  app: Hono
  store: Store
  clock: FakeClock
  /** A phone that has loaded the page, and so has its cookie. */
  phone(name: string): Promise<Phone>
  close(): void
}

export function createTestServer(database = ':memory:'): TestServer {
  const store = openStore(database)
  const clock = createFakeClock()
  const { app, close } = createApp({
    store,
    clock,
    webRoot: 'dist/web',
    config: { imageBase: 'http://images.test' },
  })
  return {
    app,
    store,
    clock,
    async phone(name) {
      const phone = createPhone(app, name)
      await phone.view()
      return phone
    },
    close() {
      close()
      store.close()
    },
  }
}
