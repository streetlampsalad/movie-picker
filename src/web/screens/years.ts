// The chosen decades in words, for the screens that show them but cannot change them.
import type { Decade } from '../../shared/decades.ts'

const list = new Intl.ListFormat('en-AU', { type: 'conjunction' })

export function yearsWords(decades: readonly Decade[]): string {
  if (decades.length === 0) return 'Movies from any year.'
  // Oldest first reads better in a sentence.
  const names = [...decades]
    .reverse()
    .map((decade) => (decade === 'older' ? 'before 1950' : `the ${String(decade)}s`))
  return `Movies from ${list.format(names)}.`
}

export function noMoreWords(decades: readonly Decade[]): string {
  return `There are no more movies for these picks${decades.length ? ' and years' : ''}.`
}
