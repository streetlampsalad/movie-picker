// Builds the one thing a phone is told, from the database and who is asking.
import type { View } from '../../shared/view.ts'
import type { Store } from '../store/store.ts'

export function buildView(store: Store, device: string): View {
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
  view.session = {
    id: session.id,
    phase: session.phase,
    batchSize: session.batchSize,
    me: {
      name: me.name,
      lastSeq: me.lastSeq,
      picksDone: me.picksDone,
      nextReady: me.nextReady,
      picks: { genres: [], themes: [] },
      superYes: null,
    },
    partner: partner
      ? {
          name: partner.name,
          picksDone: partner.picksDone,
          nextReady: partner.nextReady,
          answered: 0,
          sent: false,
        }
      : null,
    batch: null,
    preparing: null,
    askedMore: null,
    stayNotice: false,
    noMoreMovies: false,
    list: null,
  }
  return view
}
