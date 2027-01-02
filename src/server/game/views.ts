// Builds the one thing a phone is told, from the database and who is asking.
import type { View } from '../../shared/view.ts'
import type { Store } from '../store/store.ts'
import type { PreparingStatus } from './preparer.ts'
import { addedNothing, results, sentBatches } from './results.ts'

export function buildView(
  store: Store,
  device: string,
  preparing: (sessionId: string) => PreparingStatus,
): View {
  const view: View = {
    storeId: store.id,
    rev: store.rev(),
    open: null,
    notice: null,
    session: null,
  }
  const session = store.openSession()
  const people = session ? store.participants(session.id) : []
  const me = people.find((p) => p.deviceHash === device)

  if (!session || !me) {
    const [starter] = people
    if (session && starter) {
      view.open = { sessionId: session.id, startedBy: starter.name, full: people.length === 2 }
    }
    const last = store.latestSessionOf(device)
    if (last?.endedReason === 'replaced') view.notice = { kind: 'replaced', sessionId: last.id }
    return view
  }

  const partner = people.find((p) => p.id !== me.id)
  const chosen = store.superYes(me.id)
  const sentSoFar = sentBatches(store, session.id)
  const list = results(sentSoFar)
  const dealt = ['swiping', 'no_match', 'list'].includes(session.phase)
  const latest = dealt ? store.latestBatch(session.id) : null
  const votes = latest ? store.votes(latest.id) : []
  const sent = latest ? store.sentBy(latest.id) : []
  const answers = new Map(
    votes.filter((v) => v.participantId === me.id).map((v) => [v.position, v.answer]),
  )

  view.session = {
    id: session.id,
    phase: session.phase,
    batchSize: session.batchSize,
    years: { from: session.yearFrom, to: session.yearTo },
    me: {
      name: me.name,
      lastSeq: me.lastSeq,
      picksDone: me.picksDone,
      nextReady: me.nextReady,
      picks: store.picks(me.id),
      added: store.added(me.id),
      superYes: chosen && { movieId: chosen.movieId, title: chosen.title },
    },
    partner: partner
      ? {
          name: partner.name,
          picksDone: partner.picksDone,
          nextReady: partner.nextReady,
          // How far they are, and nothing about what they said.
          answered: votes.filter((v) => v.participantId === partner.id).length,
          sent: sent.includes(partner.id),
        }
      : null,
    batch: latest && {
      number: latest.number,
      movies: latest.movies.map(({ card, addedBy }) => ({
        ...card,
        addedByMe: addedBy.includes(me.id),
      })),
      answers: latest.movies.map((_, position) => answers.get(position) ?? null),
      sent: sent.includes(me.id),
    },
    preparing:
      session.phase === 'preparing'
        ? { fromList: list.length > 0, ...preparing(session.id) }
        : null,
    askedMore:
      session.moreAskedBy === null ? null : session.moreAskedBy === me.id ? 'me' : 'partner',
    stayNotice: session.stayNoticeFor === me.id,
    noMoreMovies: session.noMoreMovies,
    list:
      session.phase === 'list'
        ? {
            entries: list.map(({ movie, superBy, isNew }) => ({
              card: { ...movie.card, addedByMe: movie.addedBy.includes(me.id) },
              superBy: superBy.map((id) => (id === me.id ? 'me' : 'partner')),
              isNew,
            })),
            nothingNew: addedNothing(sentSoFar),
          }
        : null,
  }
  return view
}
