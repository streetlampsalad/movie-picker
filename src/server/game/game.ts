// The session state machine: docs/technical-spec.md#session-state. Every change is one transaction
// with no await in it, and views are published only after it commits.
import { randomInt, randomUUID } from 'node:crypto'
import type { Action } from '../../shared/actions.ts'
import { withMovie, withYear } from '../../shared/screens.ts'
import type { View } from '../../shared/view.ts'
import type { Clock } from '../clock.ts'
import type { BatchCard } from '../deck/builder.ts'
import type { EndedReason, ParticipantRow, SessionRow, Store } from '../store/store.ts'
import type { PreparingStatus } from './preparer.ts'
import { results, sentBatches } from './results.ts'
import { buildView } from './views.ts'

export const IDLE_LIMIT_MS = 12 * 60 * 60 * 1000
const SWEEP_MS = 60 * 1000

export type Outcome = { ok: true } | { ok: false; status: 409 | 410; error: string }

/** Thrown inside a transaction, so that a refused request changes nothing. */
class Refused extends Error {
  readonly status: 409 | 410
  constructor(error: string, status: 409 | 410 = 409) {
    super(error)
    this.status = status
  }
}

export interface Game {
  view(device: string): View
  /** Whether this phone is in the open session. */
  isParticipant(device: string): boolean
  /** Stores a finished batch, or records that there was nothing left. */
  finishPreparing(sessionId: string, movies: BatchCard[]): void
  /** Sends every phone its view again, after a change outside the database. */
  refresh(): void
  start(device: string, name: string, replace?: string): Outcome
  join(device: string, sessionId: string, name: string): Outcome
  end(device: string, sessionId: string): Outcome
  act(device: string, sessionId: string, action: Action): Outcome
  /** Calls `listener` after every change. Returns a function that stops it. */
  onChange(listener: () => void): () => void
  /** Stops the sweep for idle sessions. */
  close(): void
}

export interface GameDeps {
  store: Store
  clock: Clock
  preparing: (sessionId: string) => PreparingStatus
  /** Someone asked to try fetching again. */
  retry: (sessionId: string) => void
  /** The seed for every session, for tests. */
  fixedSeed?: number | undefined
}

export function createGame({ store, clock, preparing, retry, fixedSeed }: GameDeps): Game {
  const listeners = new Set<() => void>()
  const publish = () => {
    for (const listener of listeners) listener()
  }

  /** Runs one change. `fn` says whether anything changed. */
  function change(fn: () => boolean): Outcome {
    expire()
    try {
      const changed = store.transaction(() => {
        const did = fn()
        if (did) store.bumpRev()
        return did
      })
      if (changed) publish()
      return { ok: true }
    } catch (error) {
      if (error instanceof Refused) {
        return { ok: false, status: error.status, error: error.message }
      }
      throw error
    }
  }

  function finish(session: SessionRow, reason: EndedReason) {
    store.updateSession(session.id, { status: 'ended', endedReason: reason })
    store.clearSessionData(session.id)
  }

  /** Ends the open session if it has been idle too long. */
  function expire() {
    const session = store.openSession()
    if (!session || clock.now() - session.lastActivityAt < IDLE_LIMIT_MS) return
    store.transaction(() => {
      finish(session, 'expired')
      store.bumpRev()
    })
    publish()
  }

  let cancelSweep: () => void
  const sweep = () => {
    cancelSweep = clock.setTimeout(() => {
      expire()
      sweep()
    }, SWEEP_MS)
  }
  sweep()

  const addPerson = (sessionId: string, device: string, name: string, seat: 1 | 2) => {
    store.insertParticipant({
      id: randomUUID(),
      sessionId,
      deviceHash: device,
      name,
      seat,
      picksDone: false,
      nextReady: false,
      lastSeq: 0,
    })
  }

  /** Both are ready for another batch. */
  function prepare(sessionId: string) {
    store.updateSession(sessionId, {
      phase: 'preparing',
      noMoreMovies: false,
      moreAskedBy: null,
      stayNoticeFor: null,
    })
  }

  const hasList = (sessionId: string) => results(sentBatches(store, sessionId)).length > 0

  /** Picks can be changed before the first batch, and between batches. */
  const choosing = (session: SessionRow) =>
    session.phase === 'picking' || session.phase === 'no_match'

  /** Finding more takes both: one asks, and the other agrees or stays. */
  function more(
    session: SessionRow,
    me: ParticipantRow,
    action: Extract<Action, { type: 'askMore' | 'cancelMore' | 'stay' }>,
  ) {
    const latest = store.latestBatch(session.id)
    if (latest?.number !== action.batch) throw new Refused('not_this_batch')
    // The other phone has agreed already.
    if (action.type === 'askMore' && session.phase === 'preparing') return
    if (session.phase !== 'list') throw new Refused('no_list')
    const asker = session.moreAskedBy
    if (action.type === 'askMore') {
      if (asker === null) {
        store.updateSession(session.id, { moreAskedBy: me.id, stayNoticeFor: null })
      } else if (asker !== me.id) prepare(session.id)
    } else if (action.type === 'cancelMore') {
      if (asker === me.id) store.updateSession(session.id, { moreAskedBy: null })
    } else if (asker !== null && asker !== me.id) {
      store.updateSession(session.id, { moreAskedBy: null, stayNoticeFor: asker })
    }
  }

  /** What one action does. An action whose effect already holds changes nothing and is accepted. */
  function apply(
    session: SessionRow,
    me: ParticipantRow,
    people: ParticipantRow[],
    action: Action,
  ) {
    switch (action.type) {
      case 'setBatchSize':
        if (session.phase !== 'lobby') throw new Refused('batch_size_fixed')
        store.updateSession(session.id, { batchSize: action.size })
        return
      case 'start':
        if (session.phase !== 'lobby') return
        if (people.length < 2) throw new Refused('waiting_for_partner')
        store.updateSession(session.id, { phase: 'picking' })
        return
      case 'setPicks':
        if (!choosing(session) || me.picksDone) throw new Refused('not_picking')
        store.setPicks(me.id, { genres: action.genres, themes: action.themes })
        return
      case 'setMovie': {
        if (!choosing(session) || me.picksDone) throw new Refused('not_picking')
        const added = store.added(me.id)
        const next = withMovie(added, action)
        // Nothing changed, and not because it already held: there is no room to want another.
        if (next === added && action.tag !== null) throw new Refused('want_limit')
        store.setAdded(me.id, next)
        return
      }
      case 'setYear': {
        if (!choosing(session) || me.picksDone) throw new Refused('not_picking')
        const years = { from: session.yearFrom, to: session.yearTo }
        const { from, to } = withYear(years, action.end, action.year)
        store.updateSession(session.id, { yearFrom: from, yearTo: to })
        return
      }
      case 'donePicking': {
        if (me.picksDone) return
        if (!choosing(session)) throw new Refused('not_picking')
        const picks = store.picks(me.id)
        const chosen = picks.genres.length + picks.themes.length + store.added(me.id).length
        if (chosen === 0) throw new Refused('nothing_picked')
        // Between batches, finishing changed picks also means ready for the next one.
        const between = session.phase === 'no_match'
        store.updateParticipant(me.id, { picksDone: true, nextReady: between })
        const other = people.find((p) => p.id !== me.id)
        if (other && (between ? other.nextReady : other.picksDone)) prepare(session.id)
        return
      }
      case 'editPicks':
        if (!choosing(session)) throw new Refused('not_picking')
        store.updateParticipant(me.id, { picksDone: false, nextReady: false })
        return
      case 'nextBatch': {
        const latest = store.latestBatch(session.id)
        if (latest?.number !== action.batch) throw new Refused('not_this_batch')
        // The other phone's tap has already started it.
        if (session.phase === 'preparing') return
        if (session.phase !== 'no_match') throw new Refused('not_between_batches')
        if (!me.picksDone) throw new Refused('still_picking')
        store.updateParticipant(me.id, { nextReady: true })
        if (people.some((p) => p.id !== me.id && p.nextReady)) prepare(session.id)
        return
      }
      case 'askMore':
      case 'cancelMore':
      case 'stay':
        more(session, me, action)
        return
      case 'backToList':
        // The other phone's tap has already done it.
        if (session.phase === 'list') return
        if (session.phase !== 'preparing' || !hasList(session.id)) throw new Refused('no_list')
        store.updateSession(session.id, { phase: 'list' })
        return
      case 'retry':
        if (session.phase !== 'preparing') return
        retry(session.id)
        return
      case 'answer':
      case 'undo':
      case 'send':
        swipe(session, me, action)
        return
    }
  }

  /** Both have sent: on to the list, or to the choice of what next. */
  function finishBatch(sessionId: string) {
    const found = results(sentBatches(store, sessionId)).length > 0
    for (const person of store.participants(sessionId)) {
      store.updateParticipant(person.id, { nextReady: false })
    }
    store.updateSession(sessionId, { phase: found ? 'list' : 'no_match' })
  }

  function swipe(
    session: SessionRow,
    me: ParticipantRow,
    action: Extract<Action, { type: 'answer' | 'undo' | 'send' }>,
  ) {
    const batch = session.phase === 'swiping' ? store.latestBatch(session.id) : null
    if (!batch || batch.number !== action.batch) throw new Refused('not_this_batch')
    const mine = store.votes(batch.id).filter((v) => v.participantId === me.id)
    const hasSent = store.sentBy(batch.id).includes(me.id)

    if (action.type === 'send') {
      if (hasSent) return
      if (mine.length < batch.movies.length) throw new Refused('not_finished')
      store.markSent(batch.id, me.id)
      if (store.sentBy(batch.id).length === 2) finishBatch(session.id)
      return
    }
    if (hasSent) throw new Refused('already_sent')
    if (action.type === 'answer') {
      // Answers go in order, so the next one is the only one allowed.
      if (action.position !== mine.length || action.position >= batch.movies.length) {
        throw new Refused('out_of_order')
      }
      if (action.answer === 'super' && store.superYes(me.id)) throw new Refused('super_used')
      store.addVote(batch.id, {
        participantId: me.id,
        position: action.position,
        answer: action.answer,
      })
    } else {
      if (action.position !== mine.length - 1) throw new Refused('out_of_order')
      store.removeVote(batch.id, me.id, action.position)
    }
  }

  return {
    view(device) {
      expire()
      return buildView(store, device, preparing)
    },

    isParticipant(device) {
      expire()
      const open = store.openSession()
      return !!open && store.participants(open.id).some((p) => p.deviceHash === device)
    },

    finishPreparing(sessionId, movies) {
      change(() => {
        const session = store.session(sessionId)
        if (session?.status !== 'open' || session.phase !== 'preparing') return false
        const people = store.participants(sessionId)
        const again = movies.length === 0 && !hasList(sessionId)
        for (const person of people) {
          store.updateParticipant(person.id, { picksDone: !again, nextReady: false })
        }
        if (movies.length === 0) {
          // After a list there is something to go back to.
          const phase = hasList(sessionId) ? 'list' : 'picking'
          store.updateSession(sessionId, { phase, noMoreMovies: true })
          return true
        }
        const wants = people.map((person) => ({
          id: person.id,
          movies: new Set(
            store.added(person.id).flatMap((m) => (m.tag === 'want' ? [m.movieId] : [])),
          ),
        }))
        store.insertBatch(
          sessionId,
          movies.map((card) => ({
            card,
            addedBy: wants.flatMap((w) => (w.movies.has(card.movieId) ? [w.id] : [])),
          })),
          clock.now(),
        )
        store.updateSession(sessionId, { phase: 'swiping' })
        return true
      })
    },

    // A phone only takes a view with a higher `rev`, so this is a change like any other.
    refresh: () => {
      change(() => true)
    },

    start: (device, name, replace) =>
      change(() => {
        const open = store.openSession()
        if (open) {
          if (replace !== open.id) throw new Refused('session_open')
          finish(open, 'replaced')
        }
        const id = randomUUID()
        store.insertSession({
          id,
          status: 'open',
          phase: 'lobby',
          batchSize: 10,
          seed: fixedSeed ?? randomInt(2 ** 31),
          createdAt: clock.now(),
          lastActivityAt: clock.now(),
          endedReason: null,
          noMoreMovies: false,
          moreAskedBy: null,
          stayNoticeFor: null,
          yearFrom: null,
          yearTo: null,
        })
        addPerson(id, device, name, 1)
        return true
      }),

    join: (device, sessionId, name) =>
      change(() => {
        const session = store.session(sessionId)
        if (session?.status !== 'open') throw new Refused('ended', 410)
        const people = store.participants(sessionId)
        if (people.some((p) => p.deviceHash === device)) return false
        if (people.length >= 2) throw new Refused('session_full')
        addPerson(sessionId, device, name, 2)
        store.updateSession(sessionId, { lastActivityAt: clock.now() })
        return true
      }),

    end: (device, sessionId) =>
      change(() => {
        const session = store.session(sessionId)
        // Ending an ended session succeeds: both people may confirm at once.
        if (session?.status !== 'open') return false
        if (!store.participants(sessionId).some((p) => p.deviceHash === device)) {
          throw new Refused('not_joined')
        }
        finish(session, 'ended')
        return true
      }),

    act: (device, sessionId, action) =>
      change(() => {
        const session = store.session(sessionId)
        if (session?.status !== 'open') throw new Refused('ended', 410)
        const people = store.participants(sessionId)
        const me = people.find((p) => p.deviceHash === device)
        if (!me) throw new Refused('not_joined')
        // Already handled: a phone sends again when it cannot tell whether the first got through.
        if (action.seq <= me.lastSeq) return false
        apply(session, me, people, action)
        store.updateParticipant(me.id, { lastSeq: action.seq })
        store.updateSession(sessionId, { lastActivityAt: clock.now() })
        return true
      }),

    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    close() {
      cancelSweep()
    },
  }
}
