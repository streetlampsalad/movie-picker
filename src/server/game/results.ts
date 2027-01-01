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

/** Both Super Yes, then a Super Yes and a yes, then both yes, then a Super Yes against a no. */
function rank(superBy: number, yeses: number): number {
  if (superBy === 2) return 0
  if (yeses === 2) return superBy === 1 ? 1 : 2
  return 3
}

/** Everything listed, with the batch each came from. */
function listed(batches: readonly SentBatch[]) {
  let shared = false
  const found = batches.flatMap((batch) =>
    batch.movies.flatMap((movie, position) => {
      const votes = batch.votes.filter((v) => v.position === position)
      const yeses = votes.filter((v) => v.answer !== 'no').length
      const superBy = votes.filter((v) => v.answer === 'super').map((v) => v.participantId)
      if (yeses === 2) shared = true
      else if (superBy.length === 0) return []
      return [{ movie, superBy, batch: batch.number, rank: rank(superBy.length, yeses) }]
    }),
  )
  // A Super Yes the other said no to is listed, but cannot make a list by itself.
  if (!shared) return []
  // The sort keeps movies of one kind in the order they were shown.
  return found.sort((a, b) => a.rank - b.rank)
}

/** The shared list, in order. Empty while nothing has had a yes from both. */
export function results(batches: readonly SentBatch[]): ResultEntry[] {
  // The latest batch adds to a list only if there was one before it.
  const latest = listed(batches.slice(0, -1)).length > 0 ? batches.at(-1)?.number : undefined
  return listed(batches).map(({ movie, superBy, batch }) => ({
    movie,
    superBy,
    isNew: batch === latest,
  }))
}

/** True when there was a list before the latest batch, and that batch put nothing new on it. */
export function addedNothing(batches: readonly SentBatch[]): boolean {
  const before = listed(batches.slice(0, -1))
  return before.length > 0 && listed(batches).length === before.length
}

/** The batches of a session that both have sent. */
export function sentBatches(store: Store, sessionId: string): SentBatch[] {
  return store
    .batches(sessionId)
    .filter((batch) => store.sentBy(batch.id).length === 2)
    .map((batch) => ({ ...batch, votes: store.votes(batch.id) }))
}
