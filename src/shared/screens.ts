// Which screen a view shows, and how a phone's unsent actions are drawn on it. Used by the phone and
// the server, and does no input or output.
import type { Action } from './actions.ts'
import type { SessionView, View } from './view.ts'

export type ScreenName = 'start' | 'lobby' | 'picking' | 'waitingPicks' | 'preparing'

export function screenFor(view: View): ScreenName {
  const session = view.session
  if (!session) return 'start'
  switch (session.phase) {
    case 'lobby':
      return 'lobby'
    case 'picking':
      return session.me.picksDone ? 'waitingPicks' : 'picking'
    default:
      return 'preparing'
  }
}

/** Whether this person's picks may change now. */
function choosing(session: SessionView): boolean {
  return session.phase === 'picking' && !session.me.picksDone
}

const withMe = (session: SessionView, me: Partial<SessionView['me']>): SessionView => ({
  ...session,
  me: { ...session.me, ...me },
})

export interface PendingAction {
  sessionId: string
  action: Action
}

/** One action on the person's own side. One that no longer fits the view changes nothing. */
function apply(session: SessionView, action: Action): SessionView {
  switch (action.type) {
    case 'setBatchSize':
      return session.phase === 'lobby' ? { ...session, batchSize: action.size } : session
    case 'start':
      // Starting waits for the server.
      return session
    case 'setPicks':
      return choosing(session)
        ? withMe(session, { picks: { genres: action.genres, themes: action.themes } })
        : session
    case 'donePicking':
      return session.phase === 'picking' ? withMe(session, { picksDone: true }) : session
    case 'editPicks':
      return session.phase === 'picking' ? withMe(session, { picksDone: false }) : session
  }
}

/**
 * The view as the person should see it: the server's, with their pending actions drawn on top. It
 * never changes the phase, the other person, the list or which movies are in a batch.
 */
export function applyPending(view: View, pending: readonly PendingAction[]): View {
  let session = view.session
  if (!session) return view
  const mine = pending
    .filter((p) => p.sessionId === view.session?.id && p.action.seq > view.session.me.lastSeq)
    .sort((a, b) => a.action.seq - b.action.seq)
  if (mine.length === 0) return view
  for (const { action } of mine) session = apply(session, action)
  return { ...view, session }
}

/** Whether `next` is newer than the view a phone holds. */
export function isNewer(current: View | undefined, next: View): boolean {
  return !current || next.storeId !== current.storeId || next.rev > current.rev
}
