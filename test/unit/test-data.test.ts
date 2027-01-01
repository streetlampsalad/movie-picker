import { describe, expect, test } from 'vitest'
import { GENRES, THEMES } from '../../src/shared/catalogue.ts'
import { createFakeClock } from '../support/fake-clock.ts'
import { EDGE, MOVIES } from '../support/movies.ts'

// The quality floor in docs/technical-spec.md#candidates.
const usable = MOVIES.filter(
  (m) => m.vote_count >= 200 && m.vote_average >= 6 && m.poster_path && !m.adult,
)
const SEVERAL_PAGES = 3 * 20

describe('test data', () => {
  test('has the 19 genres and 20 themes, with no id used twice', () => {
    expect(new Set(GENRES.map((g) => g.id)).size).toBe(19)
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(20)
  })

  test.each(GENRES)('has several pages of $name', ({ id }) => {
    expect(usable.filter((m) => m.genre_ids.includes(id)).length).toBeGreaterThanOrEqual(
      SEVERAL_PAGES,
    )
  })

  test.each(THEMES)('has several pages of $name', ({ id }) => {
    expect(usable.filter((m) => m.keyword_ids.includes(id)).length).toBeGreaterThanOrEqual(
      SEVERAL_PAGES,
    )
  })

  test('has no id used twice, and every edge case', () => {
    const ids = new Set(MOVIES.map((m) => m.id))
    expect(ids.size).toBe(MOVIES.length)
    for (const id of Object.values(EDGE)) expect(ids).toContain(id)
  })
})

describe('fake clock', () => {
  test('runs due timers in order, including ones they add, and skips cancelled ones', () => {
    const clock = createFakeClock(0)
    const ran: [string, number][] = []
    const note = (name: string) => () => ran.push([name, clock.now()])
    clock.setTimeout(note('late'), 30)
    clock.setTimeout(() => {
      note('early')()
      clock.setTimeout(note('added'), 5)
    }, 10)
    clock.setTimeout(note('cancelled'), 20)()
    clock.advance(25)
    expect(ran).toEqual([
      ['early', 10],
      ['added', 15],
    ])
    clock.advance(5)
    expect(ran.at(-1)).toEqual(['late', 30])
    expect(clock.now()).toBe(30)
  })
})
