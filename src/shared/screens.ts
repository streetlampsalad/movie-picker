// Which screen a view shows, and how a phone's unsent actions are drawn on it. Used by the phone and
// the server, and does no input or output.
import type { Action } from './actions.ts'
import type { Answer } from './card.ts'
import {
  WANT_LIMIT,
  type AddedMovie,
  type Batch,
  type SessionView,
  type View,
  type Years,
} from './view.ts'

export type ScreenName =
  | 'start'
  | 'lobby'
  | 'picking'
  | 'waitingPicks'
  | 'preparing'
  | 'swiping'
  | 'send'
  | 'waitingBatch'
  | 'noMatch'
  | 'list'
  | 'invitation'

/**
 * With both people done, the server is already fetching. A view that says so before the phase has
 * changed is this phone's own last tap, drawn ahead of the server's answer.
 */
export function screenFor(view: View): ScreenName {
  const session = view.session
  if (!session) return 'start'
  switch (session.phase) {
    case 'lobby':
      return 'lobby'
    case 'picking':
      if (!session.me.picksDone) return 'picking'
      return session.partner?.picksDone ? 'preparing' : 'waitingPicks'
    case 'swiping':
      if (!session.batch) return 'preparing'
      if (session.batch.sent) return 'waitingBatch'
      return nextUnanswered(session.batch) < session.batch.movies.length ? 'swiping' : 'send'
    case 'no_match':
      if (!session.me.picksDone) return 'picking'
      return session.me.nextReady && session.partner?.nextReady ? 'preparing' : 'noMatch'
    case 'list':
      return session.askedMore === 'partner' ? 'invitation' : 'list'
    case 'preparing':
      return 'preparing'
  }
}

/** The position of the first movie still to answer. Answers are given in order. */
export function nextUnanswered(batch: Batch): number {
  const found = batch.answers.indexOf(null)
  return found < 0 ? batch.answers.length : found
}

/** The batch with one answer changed, if the action is for it and it has not been sent. */
function answered(
  session: SessionView,
  number: number,
  position: number,
  answer: Answer | null,
): SessionView {
  const { batch } = session
  if (session.phase !== 'swiping' || !batch || batch.sent || batch.number !== number) {
    return session
  }
  const next = nextUnanswered(batch)
  // An answer goes on the next movie. Undo takes back the latest one.
  if (position !== (answer ? next : next - 1)) return session
  const movie = batch.movies[position]
  // There is one Super Yes. Undoing the answer that used it gives it back.
  let { superYes } = session.me
  if (answer === 'super') {
    if (superYes || !movie) return session
    superYes = { movieId: movie.movieId, title: movie.title }
  } else if (batch.answers[position] === 'super') {
    superYes = null
  }
  const answers = batch.answers.map((old, i) => (i === position ? answer : old))
  return { ...session, me: { ...session.me, superYes }, batch: { ...batch, answers } }
}

/** Whether this person may be changing their picks: before the first batch, and between batches. */
function mayPick(session: SessionView): boolean {
  return session.phase === 'picking' || session.phase === 'no_match'
}

/** Whether this person's picks may change now. */
function choosing(session: SessionView): boolean {
  return mayPick(session) && !session.me.picksDone
}

const withMe = (session: SessionView, me: Partial<SessionView['me']>): SessionView => ({
  ...session,
  me: { ...session.me, ...me },
})

export interface PendingAction {
  sessionId: string
  action: Action
}

/** The added movies with one added, retagged or removed. A sixth "want to watch" is not added. */
export function withMovie(
  added: AddedMovie[],
  { movieId, title, year, posterPath, genreIds, tag }: Extract<Action, { type: 'setMovie' }>,
): AddedMovie[] {
  if (tag === null) return added.filter((m) => m.movieId !== movieId)
  const others = added.filter((m) => m.movieId !== movieId && m.tag === 'want')
  if (tag === 'want' && others.length >= WANT_LIMIT) return added
  const entry: AddedMovie = {
    movieId,
    title,
    ...(year !== undefined && { year }),
    ...(posterPath !== undefined && { posterPath }),
    genreIds,
    tag,
  }
  return added.some((m) => m.movieId === movieId)
    ? added.map((m) => (m.movieId === movieId ? entry : m))
    : [...added, entry]
}

/** The range with one end set. The other end moves too if it would be on the wrong side. */
export function withYear(years: Years, end: keyof Years, year: number | null): Years {
  const set: Years = { ...years, [end]: year }
  const crossed = set.from !== null && set.to !== null && set.from > set.to
  return crossed ? { from: year, to: year } : set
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
    case 'setMovie':
      return choosing(session)
        ? withMe(session, { added: withMovie(session.me.added, action) })
        : session
    case 'setYear':
      return choosing(session)
        ? { ...session, years: withYear(session.years, action.end, action.year) }
        : session
    case 'donePicking':
      // Between batches this also says they are ready for the next one.
      return choosing(session)
        ? withMe(session, { picksDone: true, nextReady: session.phase === 'no_match' })
        : session
    case 'editPicks':
      return mayPick(session) ? withMe(session, { picksDone: false, nextReady: false }) : session
    case 'nextBatch':
      return session.phase === 'no_match' && session.me.picksDone
        ? withMe(session, { nextReady: true })
        : session
    case 'answer':
      return answered(session, action.batch, action.position, action.answer)
    case 'undo':
      return answered(session, action.batch, action.position, null)
    case 'askMore':
      // Agreeing to the other's request starts a batch, which waits for the server.
      return session.phase === 'list' && session.askedMore === null
        ? { ...session, askedMore: 'me', stayNotice: false }
        : session
    case 'cancelMore':
      return session.askedMore === 'me' ? { ...session, askedMore: null } : session
    case 'stay':
      return session.askedMore === 'partner' ? { ...session, askedMore: null } : session
    case 'send':
    case 'retry':
    case 'backToList':
      // Sending, trying again and going back wait for the server.
      return session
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
