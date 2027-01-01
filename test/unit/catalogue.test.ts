import { describe, expect, test } from 'vitest'
import { GENRES, THEMES } from '../../src/shared/catalogue.ts'

describe('picking', () => {
  test('picking: Theme list', () => {
    expect(THEMES.map((t) => t.name)).toEqual(
      'Heist, Time travel, Time loop, True story, Based on a book, Whodunit, Spy, Courtroom, Revenge, Survival, Road trip, Coming of age, Christmas, Sport, Superhero, Space, Dystopia, Zombie, Martial arts, Australia'.split(
        ', ',
      ),
    )
    expect(GENRES).toHaveLength(19)
  })
})
