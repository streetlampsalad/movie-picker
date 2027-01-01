// Words made from a movie's data.
import type { Card } from '../../shared/card.ts'

export function runtimeLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours ? `${String(hours)}h ${String(rest).padStart(2, '0')}m` : `${String(rest)}m`
}

/** The line under a title. A missing fact is left out. */
export function cardFacts(card: Pick<Card, 'year' | 'runtime' | 'rating' | 'genres'>): string {
  return [
    card.year,
    card.runtime ? runtimeLabel(card.runtime) : undefined,
    card.rating,
    card.genres[0],
  ]
    .filter(Boolean)
    .join(' · ')
}

export type Who = 'me' | 'partner'

export function superBadge(superBy: readonly Who[], partner: string): string {
  if (superBy.length > 1) return 'Both Super Yes'
  if (superBy[0] === 'me') return 'Your Super Yes'
  if (superBy[0] === 'partner') return `${partner}’s Super Yes`
  return 'Both said yes'
}
