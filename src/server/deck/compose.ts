// The quality floor and the make-up of a batch (docs/technical-spec.md#building-a-batch). Pure.
import type { Years } from '../../shared/view.ts'
import type { Listed } from '../tmdb/movies.ts'
import type { Random } from './random.ts'

export const MIN_VOTES = 200
export const MIN_SCORE = 6
export const MIN_AGE_DAYS = 90

/** The newest release date a suggestion may have, as YYYY-MM-DD. */
export function releaseCutoff(now: number): string {
  return new Date(now - MIN_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** The release dates a suggestion may have, inside the quality floor and the years asked for. */
export function releaseWindow(now: number, { from, to }: Years): { from?: string; to: string } {
  const cutoff = releaseCutoff(now)
  const end = to === null ? cutoff : `${String(to)}-12-31`
  return {
    ...(from !== null && { from: `${String(from)}-01-01` }),
    to: end < cutoff ? end : cutoff,
  }
}

/** Whether a release date is in the years asked for. */
export function inYears(releaseDate: string, { from, to }: Years): boolean {
  const year = Number(releaseDate.slice(0, 4))
  return (from === null || year >= from) && (to === null || year <= to)
}

export function meetsFloor(movie: Listed, now: number): boolean {
  return (
    movie.voteCount >= MIN_VOTES &&
    movie.voteAverage >= MIN_SCORE &&
    movie.releaseDate !== '' &&
    movie.releaseDate <= releaseCutoff(now) &&
    Boolean(movie.posterPath) &&
    movie.overview !== '' &&
    !movie.adult
  )
}

export interface Candidate {
  id: number
  /** How well it matches each of the two people. Nought is not at all. */
  scores: [number, number]
}

type Person = 0 | 1

/** A movie someone asked to watch, and who asked. */
export interface Wanted {
  id: number
  by: readonly Person[]
}

/**
 * The ids of a batch: everything wanted, then one place in five for movies that match both people,
 * then the rest shared equally between the two, from movies that match only one. Shuffled.
 */
export function composeBatch(
  candidates: readonly Candidate[],
  wanted: readonly Wanted[],
  size: number,
  random: Random,
): number[] {
  const asked = wanted.slice(0, size)
  const chosen = asked.map((w) => w.id)
  const rest = random.shuffle(candidates.filter((c) => !chosen.includes(c.id)))
  const room = () => size - chosen.length

  // Sorting keeps the shuffled order among equals.
  const shared = rest
    .filter((c) => c.scores[0] > 0 && c.scores[1] > 0)
    .sort(
      (a, b) =>
        Math.min(...b.scores) - Math.min(...a.scores) ||
        b.scores[0] + b.scores[1] - (a.scores[0] + a.scores[1]),
    )
    .map((c) => c.id)
  const only = ([0, 1] as const).map((person) =>
    rest
      .filter((c) => c.scores[person] > 0 && c.scores[1 - person] === 0)
      .sort((a, b) => b.scores[person] - a.scores[person])
      .map((c) => c.id),
  )

  // What one person asked for counts toward their share. What both asked for is a place for both.
  const askedByBoth = asked.filter((w) => w.by.length > 1).length
  const forBoth = Math.max(0, Math.floor(size / 5) - askedByBoth)
  chosen.push(...shared.splice(0, Math.min(forBoth, room())))

  const has = ([0, 1] as const).map(
    (person) => asked.filter((w) => w.by.length === 1 && w.by[0] === person).length,
  )
  const first = Math.floor(random.next() * 2)
  const left = (person: number) => shared.length > 0 || (only[person]?.length ?? 0) > 0
  while (room() > 0 && (left(0) || left(1))) {
    // Whoever has fewer goes next. With none of their own left, a shared movie takes the place.
    const fewer = has[0] === has[1] ? first : has[0]! < has[1]! ? 0 : 1
    const turn = left(fewer) ? fewer : 1 - fewer
    chosen.push(only[turn]!.shift() ?? shared.shift()!)
    has[turn]!++
  }
  return random.shuffle(chosen)
}
