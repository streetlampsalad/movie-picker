// When a drag on the card counts as an answer.
import type { Answer } from '../../shared/card.ts'
import { SWIPE } from './tokens.ts'

interface Point {
  x: number
  y: number
}

/** Right is yes and left is no. There is no up or down swipe, so Super Yes cannot be one. */
export function swipeAnswer(
  offset: Point,
  velocity: Point,
  width: number,
): Exclude<Answer, 'super'> | null {
  // A drag that is mostly up or down is not a swipe.
  if (Math.abs(offset.y) > Math.abs(offset.x)) return null
  const far = Math.abs(offset.x) > width * SWIPE.share
  const flicked =
    Math.abs(velocity.x) > SWIPE.velocity && Math.sign(velocity.x) === Math.sign(offset.x)
  if (!far && !flicked) return null
  return offset.x > 0 ? 'yes' : 'no'
}
