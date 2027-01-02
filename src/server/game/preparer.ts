// Fetches the next batch while a session is preparing (docs/technical-spec.md#preparing-a-batch).
// One job a session, so two people finishing together cause one fetch.
import type { Preparing } from '../../shared/view.ts'
import type { Clock } from '../clock.ts'
import type { BatchCard, Deck, Taste } from '../deck/builder.ts'
import type { Store } from '../store/store.ts'
import { TmdbError, type Gateway } from '../tmdb/gateway.ts'

/** How long before trying again after an answer that retrying at once cannot fix. */
const AGAIN_MS = 8000
/** Automatic retries stop after this long. "Try again" starts them again. */
const STOP_MS = 10 * 60 * 1000

export interface Notices {
  delayMs: number
  giveUpMs: number
}

export type PreparingStatus = Pick<Preparing, 'delayed' | 'problem'>

interface Job extends PreparingStatus {
  controller: AbortController
  timers: (() => void)[]
  stopped: boolean
}

export interface Preparer {
  /** Starts and stops jobs to match the open session. Safe to call after any change. */
  sync(): void
  status(sessionId: string): PreparingStatus
  retry(sessionId: string): void
  close(): void
}

interface Deps {
  store: Store
  deck: Deck
  gateway: Gateway
  clock: Clock
  notices: Notices
  /** The status of a job changed. */
  changed: () => void
  /** A job finished, with a batch or with nothing left to show. */
  finished: (sessionId: string, movies: BatchCard[]) => void
}

export function createPreparer(deps: Deps): Preparer {
  const { store, deck, gateway, clock, notices, changed, finished } = deps
  const jobs = new Map<string, Job>()

  const taste = (participantId: string): Taste => ({
    ...store.picks(participantId),
    added: store.added(participantId).map(({ movieId, tag }) => ({ movieId, tag })),
  })

  async function fetchBatch(sessionId: string, job: Job): Promise<BatchCard[] | null> {
    const { signal } = job.controller
    while (!signal.aborted) {
      const session = store.session(sessionId)
      const [a, b] = store.participants(sessionId)
      if (!session || !a || !b) return null
      try {
        return await deck.build({
          people: [taste(a.id), taste(b.id)],
          size: session.batchSize,
          years: { from: session.yearFrom, to: session.yearTo },
          shown: store.shownMovies(sessionId),
          seed: session.seed,
          batchNumber: store.batchCount(sessionId) + 1,
          now: clock.now(),
          signal,
        })
      } catch (error) {
        if (signal.aborted) return null
        if (!(error instanceof TmdbError)) console.error('Preparing a batch failed', error)
        // What has arrived is cached, so only the rest is asked for again.
        await new Promise<void>((done) => {
          job.timers.push(clock.setTimeout(done, AGAIN_MS))
        })
      }
    }
    return null
  }

  function cancel(job: Job) {
    job.controller.abort()
    for (const stop of job.timers) stop()
  }

  function start(sessionId: string) {
    const job: Job = {
      controller: new AbortController(),
      timers: [],
      delayed: false,
      problem: null,
      stopped: false,
    }
    jobs.set(sessionId, job)
    const after = (ms: number, fn: () => void) => job.timers.push(clock.setTimeout(fn, ms))
    after(notices.delayMs, () => {
      job.delayed = true
      changed()
    })
    after(notices.giveUpMs, () => {
      job.problem = gateway.problem() ?? 'unreachable'
      changed()
    })
    after(STOP_MS, () => {
      job.problem = gateway.problem() ?? 'unreachable'
      job.stopped = true
      cancel(job)
      changed()
    })

    void fetchBatch(sessionId, job).then((movies) => {
      if (!movies || jobs.get(sessionId) !== job) return
      cancel(job)
      jobs.delete(sessionId)
      finished(sessionId, movies)
    })
  }

  return {
    sync() {
      const open = store.openSession()
      const wanted = open?.phase === 'preparing' ? open.id : undefined
      for (const [sessionId, job] of jobs) {
        if (sessionId === wanted) continue
        cancel(job)
        jobs.delete(sessionId)
      }
      if (wanted && !jobs.has(wanted)) start(wanted)
    },
    status(sessionId) {
      const job = jobs.get(sessionId)
      return { delayed: job?.delayed ?? false, problem: job?.problem ?? null }
    },
    retry(sessionId) {
      const job = jobs.get(sessionId)
      if (job && !job.stopped) {
        gateway.retryNow()
        return
      }
      // No `changed` here: this runs inside the action's transaction, which publishes when it ends.
      jobs.delete(sessionId)
      start(sessionId)
    },
    close() {
      for (const job of jobs.values()) cancel(job)
      jobs.clear()
    },
  }
}
