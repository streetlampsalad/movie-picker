// What a session's sent batches add up to.
import { describe, expect, test } from 'vitest'
import { addedNothing, results, type SentBatch } from '../../src/server/game/results.ts'
import type { Answer } from '../../src/shared/card.ts'

const card = (movieId: number) => ({
  movieId,
  title: `Movie ${String(movieId)}`,
  genres: [],
  overview: 'A story.',
})

/** A batch from each person's answers, in order. */
function batch(number: number, alex: Answer[], sam: Answer[]): SentBatch {
  const votes = (participantId: string, answers: Answer[]) =>
    answers.map((answer, position) => ({ participantId, position, answer }))
  return {
    number,
    movies: alex.map((_, i) => ({ card: card(number * 100 + i), addedBy: [] })),
    votes: [...votes('alex', alex), ...votes('sam', sam)],
  }
}

const listed = (batches: SentBatch[]) => results(batches).map((e) => e.movie.card.movieId)

describe('results', () => {
  test('results: One match', () => {
    const batches = [batch(1, ['yes', 'yes', 'no', 'no'], ['yes', 'no', 'yes', 'no'])]
    expect(listed(batches)).toEqual([100])
  })

  test('lists nothing when nobody agrees', () => {
    expect(listed([batch(1, ['yes', 'no'], ['no', 'yes'])])).toEqual([])
    expect(listed([])).toEqual([])
  })

  test('counts a Super Yes as a yes', () => {
    expect(listed([batch(1, ['super', 'no'], ['yes', 'no'])])).toEqual([100])
  })

  test('keeps the shared yeses of every batch, in the order they were shown', () => {
    const batches = [batch(1, ['no', 'yes'], ['no', 'yes']), batch(2, ['yes'], ['yes'])]
    expect(listed(batches)).toEqual([101, 200])
  })
})

/** Each listed movie with whose Super Yes it had. */
const flagged = (batches: SentBatch[]) =>
  results(batches).map((e) => [e.movie.card.movieId, e.superBy])

describe('super-yes', () => {
  test('super-yes: Super Yes and yes', () => {
    expect(flagged([batch(1, ['super'], ['yes'])])).toEqual([[100, ['alex']]])
  })

  test('super-yes: Both Super Yes the same movie', () => {
    expect(flagged([batch(1, ['super'], ['super'])])).toEqual([[100, ['alex', 'sam']]])
  })

  test('super-yes: Super Yes against a no', () => {
    expect(flagged([batch(1, ['super', 'yes'], ['no', 'yes'])])).toEqual([
      [101, []],
      [100, ['alex']],
    ])
  })

  test('super-yes: Two Super Yeses on different movies', () => {
    expect(results([batch(1, ['super', 'no'], ['no', 'super'])])).toEqual([])
  })

  test('super-yes: A shared yes arrives later', () => {
    const batches = [batch(1, ['super', 'no'], ['no', 'super']), batch(2, ['yes'], ['yes'])]
    expect(flagged(batches)).toEqual([
      [200, []],
      [100, ['alex']],
      [101, ['sam']],
    ])
  })

  test('super-yes: One of each', () => {
    // Shown in the reverse of the order they are listed in.
    const batches = [
      batch(1, ['super', 'yes', 'super', 'super'], ['no', 'yes', 'yes', 'no']),
      batch(2, ['super'], ['super']),
    ]
    // Each person has one Super Yes a session, but the order does not depend on that.
    expect(listed(batches)).toEqual([200, 102, 101, 100, 103])
  })
})

/** Each listed movie with whether it is marked new. */
const marks = (batches: SentBatch[]) => results(batches).map((e) => [e.movie.card.movieId, e.isNew])

describe('more-batches', () => {
  test('more-batches: More matches', () => {
    const batches = [batch(1, ['yes', 'no'], ['yes', 'no']), batch(2, ['yes'], ['yes'])]
    expect(marks(batches)).toEqual([
      [100, false],
      [200, true],
    ])
    expect(addedNothing(batches)).toBe(false)
  })

  test('more-batches: No more matches', () => {
    const batches = [batch(1, ['yes'], ['yes']), batch(2, ['yes'], ['no'])]
    expect(marks(batches)).toEqual([[100, false]])
    expect(addedNothing(batches)).toBe(true)
  })

  test('marks nothing new on the first list, however many batches it took', () => {
    const batches = [batch(1, ['yes'], ['no']), batch(2, ['yes'], ['yes'])]
    expect(marks(batches)).toEqual([[200, false]])
    expect(addedNothing(batches)).toBe(false)
    expect(addedNothing([])).toBe(false)
  })
})
