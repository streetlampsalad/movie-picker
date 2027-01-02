// The year range in words, for the screens that show it but cannot change it.
import type { Years } from '../../shared/view.ts'

export function yearsWords({ from, to }: Years): string {
  if (from === null) return to === null ? 'Movies from any year.' : `Movies up to ${String(to)}.`
  if (to === null) return `Movies from ${String(from)} onwards.`
  return from === to
    ? `Movies from ${String(from)} only.`
    : `Movies from ${String(from)} to ${String(to)}.`
}

export function noMoreWords({ from, to }: Years): string {
  const limited = from !== null || to !== null
  return `There are no more movies for these picks${limited ? ' and years' : ''}.`
}
