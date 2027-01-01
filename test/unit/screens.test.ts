import { describe, expect, test } from 'vitest'
import { applyPending, isNewer, screenFor, type PendingAction } from '../../src/shared/screens.ts'
import type { SessionView, View } from '../../src/shared/view.ts'

const session: SessionView = {
  id: 's1',
  phase: 'lobby',
  batchSize: 10,
  me: {
    name: 'Alex',
    lastSeq: 2,
    picksDone: false,
    nextReady: false,
    picks: { genres: [], themes: [] },
    superYes: null,
  },
  partner: { name: 'Sam', picksDone: false, nextReady: false, answered: 0, sent: false },
  batch: null,
  preparing: null,
  askedMore: null,
  stayNotice: false,
  noMoreMovies: false,
  list: null,
}
const view: View = { storeId: 'a', rev: 5, open: null, notice: null, session }

const size = (seq: number, value: 10 | 20, sessionId = 's1'): PendingAction => ({
  sessionId,
  action: { type: 'setBatchSize', size: value, seq },
})

describe('optimistic', () => {
  test('draws a pending action on the server view', () => {
    expect(applyPending(view, [size(3, 20)]).session?.batchSize).toBe(20)
  })

  test('optimistic: Push before the reply', () => {
    // The server has already counted `seq` 2, so a pushed view is not applied over again.
    expect(applyPending(view, [size(2, 20)])).toBe(view)
  })

  test('ignores an action from another session', () => {
    expect(applyPending(view, [size(3, 20, 'old')])).toBe(view)
  })

  test('applies pending actions in the order they were made', () => {
    expect(applyPending(view, [size(4, 10), size(3, 20)]).session?.batchSize).toBe(10)
  })

  test('optimistic: Own side only', () => {
    const shown = applyPending(view, [
      size(3, 20),
      { sessionId: 's1', action: { type: 'start', seq: 4 } },
    ])
    expect(shown.session?.phase).toBe('lobby')
    expect(shown.session?.partner).toBe(session.partner)
    expect(shown.session?.list).toBe(session.list)
  })

  test('optimistic: Old view', () => {
    expect(isNewer(view, { ...view, rev: 4 })).toBe(false)
    expect(isNewer(view, { ...view, rev: 5 })).toBe(false)
    expect(isNewer(view, { ...view, rev: 6 })).toBe(true)
    // A new database starts counting again.
    expect(isNewer(view, { ...view, storeId: 'b', rev: 1 })).toBe(true)
    expect(isNewer(undefined, view)).toBe(true)
  })
})

describe('screens', () => {
  test('follow the session', () => {
    expect(screenFor({ ...view, session: null })).toBe('start')
    expect(screenFor(view)).toBe('lobby')
    expect(screenFor({ ...view, session: { ...session, phase: 'picking' } })).toBe('picking')
  })
})
