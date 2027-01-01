// Steps that the API tests share: two phones taken through a night against the made-up TMDB.
import { expect } from 'vitest'
import type { View } from '../../src/shared/view.ts'
import type { Phone } from './phones.ts'

export const COMEDY = 35
export const THRILLER = 53

export interface Choice {
  genres?: number[]
  themes?: number[]
}

const pause = () => new Promise((done) => setTimeout(done, 5))

/** The view once it passes `test`, which the server reaches in its own time. */
export async function until(phone: Phone, test: (view: View) => boolean): Promise<View> {
  let view = await phone.view()
  for (let i = 0; i < 1000 && !test(view); i++) {
    await pause()
    view = await phone.view()
  }
  expect(test(view)).toBe(true)
  return view
}

export const swiping = (phone: Phone, batch = 1) =>
  until(phone, (v) => v.session?.phase === 'swiping' && v.session.batch?.number === batch)

export async function choose(phone: Phone, { genres = [], themes = [] }: Choice) {
  await phone.act({ type: 'setPicks', genres, themes })
  await phone.act({ type: 'donePicking' })
}

/** Both join, start and say what they want. The second person's last tap starts the fetch. */
export async function pick(
  alex: Phone,
  sam: Phone,
  a: Choice = { genres: [COMEDY] },
  b: Choice = { genres: [THRILLER] },
) {
  await alex.start()
  await sam.join()
  await alex.act({ type: 'start' })
  await choose(alex, a)
  await choose(sam, b)
}

/** Answers a whole batch: `yes` lists the positions to say yes to, and the rest get no. */
export async function answerBatch(phone: Phone, yes: number[] | 'all', batch = 1) {
  const count = (await swiping(phone, batch)).session?.batch?.movies.length ?? 0
  for (let position = 0; position < count; position++) {
    const answer = yes === 'all' || yes.includes(position) ? 'yes' : 'no'
    await phone.act({ type: 'answer', batch, position, answer })
  }
}

export async function answerAndSend(phone: Phone, yes: number[] | 'all', batch = 1) {
  await answerBatch(phone, yes, batch)
  return phone.act({ type: 'send', batch })
}
