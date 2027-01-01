// Everything a person does inside a session: docs/technical-spec.md#actions.
import type { BatchSize, Picks, View } from './view.ts'

export type ActionBody =
  | { type: 'setBatchSize'; size: BatchSize }
  | { type: 'start' }
  | ({ type: 'setPicks' } & Picks)
  | { type: 'donePicking' }
  | { type: 'editPicks' }

/** `seq` rises with every action a phone creates, so that each is handled once. */
export type Action = ActionBody & { seq: number }

/** What a refused request is answered with. */
export interface Refusal {
  error: string
  view: View
}
