// The decades a person can turn on, and what being on means. Used by the phone and the server.

/** Each is the first year of a decade, except "older": everything before the earliest. Newest first. */
export const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 'older'] as const

export type Decade = (typeof DECADES)[number]

const EARLIEST = 1950

export const decadeName = (decade: Decade) => (decade === 'older' ? 'Older' : `${String(decade)}s`)

/** The first and last year of a decade. "older" has no first. */
export function yearsOf(decade: Decade): { from?: number; to: number } {
  return decade === 'older' ? { to: EARLIEST - 1 } : { from: decade, to: decade + 9 }
}

/** Whether a year is in a decade that is on. With none on, every year is. */
export function inDecades(year: number, decades: readonly Decade[]): boolean {
  if (decades.length === 0) return true
  return decades.map(yearsOf).some(({ from, to }) => year >= (from ?? 0) && year <= to)
}

/** The decades with one turned on or off, in the order they are offered. */
export function withDecade(decades: readonly Decade[], decade: Decade, on: boolean): Decade[] {
  return DECADES.filter((each) => (each === decade ? on : decades.includes(each)))
}
