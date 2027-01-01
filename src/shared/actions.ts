// Everything a person does inside a session: docs/technical-spec.md#actions.
import type { Answer } from './card.ts'
import type { BatchSize, Picks, View } from './view.ts'

export type ActionBody =
  | { type: 'setBatchSize'; size: BatchSize }
  | { type: 'start' }
  | ({ type: 'setPicks' } & Picks)
  | { type: 'donePicking' }
  | { type: 'editPicks' }
  // `batch` is a batch number, so that a late action for an old batch is refused.
  | { type: 'answer'; batch: number; position: number; answer: Answer }
  | { type: 'undo'; batch: number; position: number }
  | { type: 'send'; batch: number }
  // Ready for another batch after one with no shared yes.
  | { type: 'nextBatch'; batch: number }
  | { type: 'retry' }

/** `seq` rises with every action a phone creates, so that each is handled once. */
export type Action = ActionBody & { seq: number }

/** What a refused request is answered with. */
export interface Refusal {
  error: string
  view: View
}
