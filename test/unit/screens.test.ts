import { describe, expect, test } from 'vitest'
import { applyPending, isNewer, screenFor, type PendingAction } from '../../src/shared/screens.ts'
import type { Decade } from '../../src/shared/decades.ts'
import type { SessionView, View } from '../../src/shared/view.ts'

const session: SessionView = {
  id: 's1',
  phase: 'lobby',
  batchSize: 10,
  decades: [],
  me: {
    name: 'Alex',
    lastSeq: 2,
    picksDone: false,
    nextReady: false,
    picks: { genres: [], themes: [] },
    superYes: null,
    added: [],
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

  test('draws a decade turned on or off, newest first', () => {
    const picking: View = { ...view, session: { ...session, phase: 'picking' } }
    const turn = (seq: number, decade: Decade, on: boolean): PendingAction => ({
      sessionId: 's1',
      action: { type: 'setDecade', decade, on, seq },
    })
    const shown = (...pending: PendingAction[]) => applyPending(picking, pending).session?.decades
    expect(shown(turn(3, 'older', true), turn(4, 1990, true))).toEqual([1990, 'older'])
    expect(shown(turn(3, 1990, true), turn(4, 1990, true))).toEqual([1990])
    expect(shown(turn(3, 1990, true), turn(4, 1990, false))).toEqual([])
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

  test('go straight to preparing for the last to finish picking', () => {
    const done = { type: 'donePicking', seq: 3 } as const
    const picking: SessionView = { ...session, phase: 'picking' }
    const last: View = {
      ...view,
      session: { ...picking, partner: { ...session.partner!, picksDone: true } },
    }
    expect(screenFor(applyPending(last, [{ sessionId: 's1', action: done }]))).toBe('preparing')
    const first: View = { ...view, session: picking }
    expect(screenFor(applyPending(first, [{ sessionId: 's1', action: done }]))).toBe('waitingPicks')
  })
})

describe('answering', () => {
  const card = { movieId: 1, title: 'A', genres: [], overview: '', addedByMe: false }
  const swiping: SessionView = {
    ...session,
    phase: 'swiping',
    batch: { number: 1, movies: [card, card, card], answers: ['yes', null, null], sent: false },
  }
  const at = (over: Partial<SessionView> = {}): View => ({
    ...view,
    session: { ...swiping, ...over },
  })
  const act = (action: PendingAction['action'], from = at()) =>
    applyPending(from, [{ sessionId: 's1', action }]).session?.batch?.answers

  test('draws the next answer and an undo, and nothing out of turn', () => {
    const answer = { type: 'answer', batch: 1, answer: 'no', seq: 3 } as const
    expect(act({ ...answer, position: 1 })).toEqual(['yes', 'no', null])
    expect(act({ ...answer, position: 2 })).toEqual(['yes', null, null])
    expect(act({ ...answer, position: 1, batch: 2 })).toEqual(['yes', null, null])
    expect(act({ type: 'undo', batch: 1, position: 0, seq: 3 })).toEqual([null, null, null])
    expect(act({ type: 'undo', batch: 1, position: 1, seq: 3 })).toEqual(['yes', null, null])
  })

  test('draws a Super Yes as used, once, and gives it back on undo', () => {
    const used = (from: View, action: PendingAction['action']) =>
      applyPending(from, [{ sessionId: 's1', action }])
    const answer = { type: 'answer', batch: 1, position: 1, answer: 'super', seq: 3 } as const
    const given = used(at(), answer)
    expect(given.session?.me.superYes).toEqual({ movieId: card.movieId, title: card.title })
    expect(given.session?.batch?.answers).toEqual(['yes', 'super', null])
    const back = used(given, { type: 'undo', batch: 1, position: 1, seq: 3 })
    expect(back.session?.me.superYes).toBeNull()
    const second = used(given, { ...answer, position: 2 })
    expect(second.session?.batch?.answers).toEqual(['yes', 'super', null])
  })

  test('optimistic: Push during a save', () => {
    // The server's view arrives again with something else changed, before it has the answer.
    const pushed = { ...at({ partner: { ...session.partner!, answered: 5 } }), rev: 6 }
    expect(act({ type: 'answer', batch: 1, position: 1, answer: 'no', seq: 3 }, pushed)).toEqual([
      'yes',
      'no',
      null,
    ])
  })

  test('waits for the server before saying a batch is sent', () => {
    const done = at({ batch: { ...swiping.batch!, answers: ['yes', 'no', 'no'] } })
    expect(screenFor(done)).toBe('send')
    const shown = applyPending(done, [
      { sessionId: 's1', action: { type: 'send', batch: 1, seq: 3 } },
    ])
    expect(screenFor(shown)).toBe('send')
  })
})

describe('between batches', () => {
  const between = (me: Partial<SessionView['me']> = {}): View => ({
    ...view,
    session: {
      ...session,
      phase: 'no_match',
      me: { ...session.me, picksDone: true, picks: { genres: [35], themes: [] }, ...me },
      batch: { number: 1, movies: [], answers: [], sent: true },
    },
  })
  const act = (from: View, action: PendingAction['action']) =>
    applyPending(from, [{ sessionId: 's1', action }])

  test('shows the choice of what next, the picks while changing them, and the list', () => {
    expect(screenFor(between())).toBe('noMatch')
    expect(screenFor(between({ picksDone: false }))).toBe('picking')
    expect(screenFor({ ...view, session: { ...session, phase: 'list' } })).toBe('list')
  })

  test('draws being ready, changing picks and finishing them, and never the next batch', () => {
    const ready = act(between(), { type: 'nextBatch', batch: 1, seq: 3 })
    expect(ready.session).toMatchObject({ phase: 'no_match', me: { nextReady: true } })
    const changing = act(ready, { type: 'editPicks', seq: 3 })
    expect(changing.session?.me).toMatchObject({ picksDone: false, nextReady: false })
    const picked = act(changing, { type: 'setPicks', genres: [27], themes: [], seq: 3 })
    expect(picked.session?.me.picks.genres).toEqual([27])
    const done = act(picked, { type: 'donePicking', seq: 3 })
    expect(done.session?.me).toMatchObject({ picksDone: true, nextReady: true })
    expect(done.session?.phase).toBe('no_match')
  })

  test('go straight to preparing for the last to be ready', () => {
    const last = between()
    last.session!.partner = { ...session.partner!, picksDone: true, nextReady: true }
    expect(screenFor(act(last, { type: 'nextBatch', batch: 1, seq: 3 }))).toBe('preparing')
  })

  test('does not make a person ready by a late second tap on Done', () => {
    const late = act(between(), { type: 'donePicking', seq: 3 })
    expect(late.session?.me.nextReady).toBe(false)
  })
})

describe('added movies', () => {
  const picking: View = { ...view, session: { ...session, phase: 'picking' } }
  const movie = { movieId: 1, title: 'One', genreIds: [18] }
  const set = (from: View, movieId: number, tag: 'want' | 'like' | null) =>
    applyPending(from, [
      { sessionId: 's1', action: { type: 'setMovie', ...movie, movieId, tag, seq: 3 } },
    ])
  const added = (from: View) => from.session?.me.added.map((m) => [m.movieId, m.tag])

  test('draws adding, changing a tag and removing', () => {
    const one = set(picking, 1, 'want')
    expect(added(one)).toEqual([[1, 'want']])
    const two = set(one, 2, 'like')
    expect(added(set(two, 1, 'like'))).toEqual([
      [1, 'like'],
      [2, 'like'],
    ])
    expect(added(set(two, 1, null))).toEqual([[2, 'like']])
  })

  test('does not draw a sixth movie to watch', () => {
    const five = [1, 2, 3, 4, 5].reduce((from, id) => set(from, id, 'want'), picking)
    expect(added(set(five, 6, 'want'))).toHaveLength(5)
    expect(added(set(five, 6, 'like'))).toHaveLength(6)
    expect(added(set(five, 5, 'want'))).toHaveLength(5)
  })
})

describe('finding more', () => {
  const list = (over: Partial<SessionView> = {}): View => ({
    ...view,
    session: {
      ...session,
      phase: 'list',
      batch: { number: 1, movies: [], answers: [], sent: true },
      list: { entries: [], nothingNew: false },
      ...over,
    },
  })
  const act = (from: View, type: 'askMore' | 'cancelMore' | 'stay') =>
    applyPending(from, [{ sessionId: 's1', action: { type, batch: 1, seq: 3 } }]).session

  test('shows an invitation to the one who has been asked', () => {
    expect(screenFor(list())).toBe('list')
    expect(screenFor(list({ askedMore: 'me' }))).toBe('list')
    expect(screenFor(list({ askedMore: 'partner' }))).toBe('invitation')
  })

  test('draws asking, cancelling and staying, and never the next batch', () => {
    expect(act(list({ stayNotice: true }), 'askMore')).toMatchObject({
      phase: 'list',
      askedMore: 'me',
      stayNotice: false,
    })
    expect(act(list({ askedMore: 'me' }), 'cancelMore')?.askedMore).toBeNull()
    expect(act(list({ askedMore: 'partner' }), 'stay')?.askedMore).toBeNull()
    // Agreeing starts a batch, which only the server can do.
    expect(act(list({ askedMore: 'partner' }), 'askMore')?.askedMore).toBe('partner')
  })
})
