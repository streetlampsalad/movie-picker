// What a session's sent batches add up to: docs/technical-spec.md#results-and-the-shared-list. Worked
// out from the votes each time, and never stored.
import type { Store, StoredMovie, VoteRow } from '../store/store.ts'

/** A batch both people have sent. */
export interface SentBatch {
  number: number
  movies: StoredMovie[]
  votes: VoteRow[]
}

export interface ResultEntry {
  movie: StoredMovie
  /** The people who gave it their Super Yes, by participant id. */
  superBy: string[]
  isNew: boolean
}

/** The shared list, in order. Empty while nothing has had a yes from both. */
export function results(batches: readonly SentBatch[]): ResultEntry[] {
  return batches.flatMap((batch) =>
    batch.movies.flatMap((movie, position) => {
      const yeses = batch.votes.filter((v) => v.position === position && v.answer !== 'no')
      return yeses.length === 2 ? [{ movie, superBy: [], isNew: false }] : []
    }),
  )
}

/** The batches of a session that both have sent. */
export function sentBatches(store: Store, sessionId: string): SentBatch[] {
  return store
    .batches(sessionId)
    .filter((batch) => store.sentBy(batch.id).length === 2)
    .map((batch) => ({ ...batch, votes: store.votes(batch.id) }))
}
