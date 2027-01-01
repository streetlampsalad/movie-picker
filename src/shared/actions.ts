// Everything a person does inside a session: docs/technical-spec.md#actions.
import type { BatchSize, View } from './view.ts'

export type ActionBody = { type: 'setBatchSize'; size: BatchSize } | { type: 'start' }

/** `seq` rises with every action a phone creates, so that each is handled once. */
export type Action = ActionBody & { seq: number }

/** What a refused request is answered with. */
export interface Refusal {
  error: string
  view: View
}
