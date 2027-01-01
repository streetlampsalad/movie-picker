// The only code that calls the TMDB API, and what keeps the app under its limits
// (docs/technical-spec.md#the-gateway).
import type { Clock } from '../clock.ts'

export type Problem = 'busy' | 'unreachable'

export class TmdbError extends Error {
  readonly kind: Problem | 'not_found' | 'cancelled'
  /** For `busy`: how long until TMDB may be asked again. */
  readonly retryAfterMs: number | undefined
  constructor(kind: TmdbError['kind'], retryAfterMs?: number) {
    super(`TMDB: ${kind}`)
    this.kind = kind
    this.retryAfterMs = retryAfterMs
  }
}

/** `background` prepares a batch and waits its turn. `interactive` has a person waiting. */
export type Kind = 'background' | 'interactive'

export interface Gateway {
  get(
    path: string,
    query: Record<string, string>,
    options: { kind: Kind; signal?: AbortSignal | undefined },
  ): Promise<unknown>
  /** What went wrong last, until something works again. */
  problem(): Problem | null
  /** Skips the waits after failures. A wait TMDB asked for still stands. */
  retryNow(): void
}

export interface GatewayOptions {
  apiBase: string
  token?: string | undefined
  clock: Clock
  maxPerSecond?: number
  maxInFlight?: number
  random?: () => number
  fetch?: (
    url: string,
    init: { headers: Record<string, string>; signal: AbortSignal },
  ) => Promise<Response>
}

const CACHE_MS = 24 * 60 * 60 * 1000
const CACHE_ENTRIES = 2000
const TIMEOUT_MS = 10_000
const BACKOFF_MS = [1000, 2000, 4000, 8000]

interface Waiter {
  kind: Kind
  done: (value: unknown) => void
  fail: (error: TmdbError) => void
}

interface Request {
  url: string
  waiters: Set<Waiter>
  failures: number
  /** Ends the request while it is in progress. */
  abort?: () => void
  /** Ends the wait before it is tried again. */
  wake?: () => void
  cancelWake?: () => void
}

export function createGateway(options: GatewayOptions): Gateway {
  const { apiBase, token, clock } = options
  const maxPerSecond = options.maxPerSecond ?? 20
  const maxInFlight = options.maxInFlight ?? 4
  const random = options.random ?? Math.random
  const send = options.fetch ?? fetch

  const cache = new Map<string, { at: number; value: unknown }>()
  /** Every request that is queued, in progress or waiting to be tried again. */
  const requests = new Map<string, Request>()
  let queue: Request[] = []
  let flying = 0
  let starts: number[] = []
  let pausedUntil = 0
  let steps = 0
  let problem: Problem | null = null
  let cancelPump = () => {}

  const backoff = (step: number) =>
    (BACKOFF_MS[Math.min(step, BACKOFF_MS.length - 1)] ?? 0) * (1 + random() * 0.2)

  const pumpAt = (time: number) => {
    cancelPump()
    cancelPump = clock.setTimeout(pump, time - clock.now())
  }

  function pump() {
    const now = clock.now()
    if (now < pausedUntil) {
      if (queue.length > 0) pumpAt(pausedUntil)
      return
    }
    while (queue.length > 0 && flying < maxInFlight) {
      starts = starts.filter((at) => at > now - 1000)
      if (starts.length >= maxPerSecond) {
        pumpAt((starts[0] ?? now) + 1000)
        return
      }
      const request = queue.shift()
      if (request) {
        starts.push(now)
        void run(request)
      }
    }
  }

  function settle(request: Request, waiters: Waiter[], outcome: (waiter: Waiter) => void) {
    for (const waiter of waiters) {
      request.waiters.delete(waiter)
      outcome(waiter)
    }
    if (request.waiters.size === 0) requests.delete(request.url)
  }
  const failAll = (request: Request, error: TmdbError) => {
    settle(request, [...request.waiters], (w) => {
      w.fail(error)
    })
  }
  const failInteractive = (request: Request, error: TmdbError) => {
    settle(
      request,
      [...request.waiters].filter((w) => w.kind === 'interactive'),
      (w) => {
        w.fail(error)
      },
    )
  }
  const busy = () => new TmdbError('busy', Math.max(0, pausedUntil - clock.now()))

  /** TMDB said to slow down: nothing at all is sent until the wait is over. */
  function pause(request: Request, retryAfter: string | null) {
    const now = clock.now()
    // Refusals that arrive during a pause belong to the same burst.
    const fresh = now >= pausedUntil
    const seconds = retryAfter === null ? Number.NaN : Number(retryAfter)
    const date = retryAfter === null ? Number.NaN : Date.parse(retryAfter)
    let until: number
    if (Number.isFinite(seconds)) until = now + seconds * 1000
    else if (Number.isFinite(date)) until = date
    else until = fresh ? now + backoff(steps) : pausedUntil
    if (fresh) steps += 1
    pausedUntil = Math.max(pausedUntil, until)
    problem = 'busy'

    queue.unshift(request)
    for (const waiting of [...queue]) failInteractive(waiting, busy())
    queue = queue.filter((r) => r.waiters.size > 0)
  }

  /** A server error or no answer: only this request waits, and the queue keeps moving. */
  function failed(request: Request) {
    problem = 'unreachable'
    failInteractive(request, new TmdbError('unreachable'))
    if (request.waiters.size === 0) return
    const wake = () => {
      request.cancelWake?.()
      delete request.wake
      queue.unshift(request)
      pump()
    }
    request.wake = wake
    request.cancelWake = clock.setTimeout(wake, backoff(request.failures))
    request.failures += 1
  }

  async function run(request: Request) {
    flying += 1
    const controller = new AbortController()
    const cancelTimeout = clock.setTimeout(() => {
      controller.abort()
    }, TIMEOUT_MS)
    request.abort = () => {
      controller.abort()
    }
    try {
      const response = await send(request.url, {
        headers: { Accept: 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        signal: controller.signal,
      })
      if (response.ok) {
        const value: unknown = await response.json()
        steps = 0
        problem = null
        cache.set(request.url, { at: clock.now(), value })
        const [oldest] = cache.keys()
        if (cache.size > CACHE_ENTRIES && oldest !== undefined) cache.delete(oldest)
        settle(request, [...request.waiters], (w) => {
          w.done(value)
        })
      } else {
        await response.body?.cancel()
        if (response.status === 429) pause(request, response.headers.get('Retry-After'))
        else if (response.status >= 500) failed(request)
        else if (response.status === 404) failAll(request, new TmdbError('not_found'))
        else {
          const why = response.status === 401 ? ': check the token' : ''
          console.error(`TMDB refused a request with ${String(response.status)}${why}`)
          problem = 'unreachable'
          failAll(request, new TmdbError('unreachable'))
        }
      }
    } catch {
      // Aborted because nobody is waiting any more, or a real failure.
      if (request.waiters.size > 0) failed(request)
    } finally {
      cancelTimeout()
      delete request.abort
      flying -= 1
      pump()
    }
  }

  /** Nobody is waiting for it: take it out of the queue, or stop it. */
  function drop(request: Request) {
    requests.delete(request.url)
    queue = queue.filter((r) => r !== request)
    request.cancelWake?.()
    request.abort?.()
  }

  return {
    get(path, query, { kind, signal }) {
      const url = new URL(apiBase + path)
      for (const key of Object.keys(query).sort()) url.searchParams.set(key, query[key] ?? '')
      const key = url.toString()

      const hit = cache.get(key)
      if (hit && clock.now() - hit.at < CACHE_MS) {
        // Back to the end of the line, so that the least recently used goes first.
        cache.delete(key)
        cache.set(key, hit)
        return Promise.resolve(hit.value)
      }
      if (signal?.aborted) return Promise.reject(new TmdbError('cancelled'))
      if (kind === 'interactive' && clock.now() < pausedUntil) return Promise.reject(busy())

      return new Promise((done, fail) => {
        let request = requests.get(key)
        const fresh = !request
        request ??= { url: key, waiters: new Set(), failures: 0 }
        const joined = request
        const waiter: Waiter = {
          kind,
          done: (value) => {
            signal?.removeEventListener('abort', abort)
            done(value)
          },
          fail: (error) => {
            signal?.removeEventListener('abort', abort)
            fail(error)
          },
        }
        const abort = () => {
          joined.waiters.delete(waiter)
          fail(new TmdbError('cancelled'))
          if (joined.waiters.size === 0) drop(joined)
        }
        signal?.addEventListener('abort', abort, { once: true })
        joined.waiters.add(waiter)
        if (fresh) {
          requests.set(key, joined)
          queue.push(joined)
          pump()
        }
      })
    },
    problem: () => problem,
    retryNow() {
      for (const request of [...requests.values()]) request.wake?.()
    },
  }
}
