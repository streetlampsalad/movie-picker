// What a request body may hold. Anything else is refused.
import { z } from 'zod'
import type { Action } from '../../shared/actions.ts'
import { NAME_LENGTH } from '../../shared/view.ts'

const name = z.string().trim().min(1).max(NAME_LENGTH)
const seq = z.int().positive()

export const startBody = z.object({ name, replace: z.string().optional() })
export const joinBody = z.object({ name })

export const actionBody: z.ZodType<Action> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('setBatchSize'), seq, size: z.literal([10, 20]) }),
  z.object({ type: z.literal('start'), seq }),
])
