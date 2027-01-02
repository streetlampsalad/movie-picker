// Everything a person does inside a session: docs/technical-spec.md#actions.
import type { Answer } from './card.ts'
import type { Decade } from './decades.ts'
import type { BatchSize, Found, Picks, Tag, View } from './view.ts'

export type ActionBody =
  | { type: 'setBatchSize'; size: BatchSize }
  | { type: 'start' }
  | ({ type: 'setPicks' } & Picks)
  // One added movie with its tag, or removed when the tag is null.
  | ({ type: 'setMovie'; tag: Tag | null } & Found)
  // One of the shared decades, on or off. One at a time, so two phones cannot undo each other.
  | { type: 'setDecade'; decade: Decade; on: boolean }
  | { type: 'donePicking' }
  | { type: 'editPicks' }
  // `batch` is a batch number, so that a late action for an old batch is refused.
  | { type: 'answer'; batch: number; position: number; answer: Answer }
  | { type: 'undo'; batch: number; position: number }
  | { type: 'send'; batch: number }
  // Ready for another batch after one with no shared yes.
  | { type: 'nextBatch'; batch: number }
  // From the list: ask to find more (or agree to), take that back, or turn the other's request down.
  | { type: 'askMore'; batch: number }
  | { type: 'cancelMore'; batch: number }
  | { type: 'stay'; batch: number }
  // Stop waiting for more movies and return to the list.
  | { type: 'backToList' }
  | { type: 'retry' }

/** `seq` rises with every action a phone creates, so that each is handled once. */
export type Action = ActionBody & { seq: number }

/** What a refused request is answered with. */
export interface Refusal {
  error: string
  view: View
}
