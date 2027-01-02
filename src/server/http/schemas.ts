// What a request body may hold. Anything else is refused.
import { z } from 'zod'
import type { Action } from '../../shared/actions.ts'
import { GENRES, THEMES } from '../../shared/catalogue.ts'
import { NAME_LENGTH, OLDEST_YEAR } from '../../shared/view.ts'

const name = z.string().trim().min(1).max(NAME_LENGTH)
const seq = z.int().positive()
const batch = z.int().positive()
const position = z.int().min(0)
/** A set of the ids the app offers, each at most once. */
const ids = (offered: readonly { id: number }[]) =>
  z
    .array(z.literal(offered.map((item) => item.id)))
    .max(offered.length)
    .refine((list) => new Set(list).size === list.length)

/** A title, or the start of one. */
export const searchQuery = z.string().trim().min(2).max(100)

export const startBody = z.object({ name, replace: z.string().optional() })
export const joinBody = z.object({ name })

export const actionBody: z.ZodType<Action> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('setBatchSize'), seq, size: z.literal([10, 20]) }),
  z.object({ type: z.literal('start'), seq }),
  z.object({ type: z.literal('setPicks'), seq, genres: ids(GENRES), themes: ids(THEMES) }),
  z.object({
    type: z.literal('setMovie'),
    seq,
    tag: z.literal(['want', 'like']).nullable(),
    movieId: z.int().positive(),
    title: z.string().min(1).max(300),
    year: z.int().min(1800).max(3000).optional(),
    // It is put into an address, so it may only be a plain file name.
    posterPath: z
      .string()
      .regex(/^\/[\w-]+\.\w+$/)
      .optional(),
    genreIds: z.array(z.int().positive()).max(30),
  }),
  z.object({
    type: z.literal('setYear'),
    seq,
    end: z.literal(['from', 'to']),
    year: z.int().min(OLDEST_YEAR).max(3000).nullable(),
  }),
  z.object({ type: z.literal('donePicking'), seq }),
  z.object({ type: z.literal('editPicks'), seq }),
  z.object({
    type: z.literal('answer'),
    seq,
    batch,
    position,
    answer: z.literal(['yes', 'no', 'super']),
  }),
  z.object({ type: z.literal('undo'), seq, batch, position }),
  z.object({ type: z.literal('send'), seq, batch }),
  z.object({ type: z.literal('nextBatch'), seq, batch }),
  z.object({ type: z.literal('askMore'), seq, batch }),
  z.object({ type: z.literal('cancelMore'), seq, batch }),
  z.object({ type: z.literal('stay'), seq, batch }),
  z.object({ type: z.literal('backToList'), seq }),
  z.object({ type: z.literal('retry'), seq }),
])
