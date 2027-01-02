// Steps that the browser tests share: two phones, loaded as real phones load the app, over plain
// HTTP by a name that is not localhost.
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import type { View } from '../../src/shared/view.ts'
import { startAppServer, type AppServer } from './app-server.ts'
import { startFakeTmdb, type FakeTmdb } from './fake-tmdb.ts'
import type { FakeMovie } from './movies.ts'

// check.sh points movie.test at the container itself.
export const HOST = 'movie.test'

export const address = (server: AppServer) => `http://${HOST}:${String(server.port)}/`

export interface Phone {
  context: BrowserContext
  page: Page
}

export async function openPhone(browser: Browser, server: AppServer): Promise<Phone> {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(address(server))
  return { context, page }
}

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true })

/** Starts a session as the named person, from the start screen. */
export async function start(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await button(page, 'Start a session').click()
  await expect(heading(page, 'Who’s in')).toBeVisible()
}

export async function join(page: Page, name: string, starter: string) {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await button(page, `Join ${starter}’s session`).click()
  await expect(heading(page, 'Who’s in')).toBeVisible()
}

/** Alex and Sam, both in the lobby. */
export async function lobby(browser: Browser, server: AppServer) {
  const alex = await openPhone(browser, server)
  await start(alex.page, 'Alex')
  const sam = await openPhone(browser, server)
  await join(sam.page, 'Sam', 'Alex')
  await expect(alex.page.getByRole('listitem').filter({ hasText: 'Sam' })).toBeVisible()
  return { alex, sam }
}

export async function closeAll(...phones: Phone[]) {
  for (const phone of phones) await phone.context.close()
}

/** Accessibility scan aside: every control a thumb can reach is at least 48 pixels each way. */
export async function smallControls(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a[href], input, select')]
      .filter((el) => el.checkVisibility() && !el.closest('[inert]'))
      // A hidden radio button is pressed by its label.
      .map((el) => (el instanceof HTMLInputElement && el.type === 'radio' ? el.labels![0]! : el))
      .map((el) => ({ el: el.outerHTML.slice(0, 80), box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 47.9 || box.height < 47.9)
      .map(({ el, box }) => `${el} is ${String(box.width)}x${String(box.height)}`),
  )
}

export const COMEDY = 'Comedy'
export const THRILLER = 'Thriller'

export interface Night {
  server: AppServer
  tmdb: FakeTmdb
  alex: Phone
  sam: Phone
  close(): Promise<void>
}

export interface NightOptions {
  movies?: readonly FakeMovie[]
  env?: Record<string, string>
  /** The made-up TMDB refuses more than this many requests in a second. */
  maxPerSecond?: number
}

/** A server with the made-up TMDB behind it, and two phones on the picking screen. */
export async function picking(browser: Browser, options: NightOptions = {}): Promise<Night> {
  const tmdb = await startFakeTmdb({
    publicHost: HOST,
    ...(options.movies && { movies: options.movies }),
    ...(options.maxPerSecond && { maxPerSecond: options.maxPerSecond }),
  })
  const server = await startAppServer({
    TMDB_API_BASE: tmdb.apiBase,
    TMDB_IMAGE_BASE: tmdb.imageBase,
    FIXED_SEED: '2027',
    ...options.env,
  })
  const { alex, sam } = await lobby(browser, server)
  await button(alex.page, 'Start').click()
  for (const phone of [alex, sam]) {
    await expect(heading(phone.page, 'What are you in the mood for?')).toBeVisible()
  }
  return {
    server,
    tmdb,
    alex,
    sam,
    async close() {
      await closeAll(alex, sam)
      await server.stop()
      await tmdb.close()
    },
  }
}

export async function choose(page: Page, ...names: string[]) {
  for (const name of names) await button(page, name).click()
  await button(page, 'Done').click()
}

export const card = (page: Page) => page.getByTestId('top-card')
export const title = (page: Page) => card(page).getByRole('heading', { level: 2 })
export const count = (page: Page) => page.getByText(/^\d+ of \d+$/)

/** Two phones with the same batch in front of them. */
export async function swiping(browser: Browser, options: NightOptions = {}): Promise<Night> {
  const night = await picking(browser, options)
  await choose(night.alex.page, COMEDY)
  await choose(night.sam.page, THRILLER)
  for (const phone of [night.alex, night.sam]) await expect(card(phone.page)).toBeVisible()
  return night
}

/** What the server says this phone should see. */
export function serverView(page: Page): Promise<View> {
  return page.evaluate(async () => (await (await fetch('/api/view')).json()) as View)
}

export const serverAnswers = async (page: Page) =>
  (await serverView(page)).session?.batch?.answers.filter(Boolean)

/** Taps one answer and waits for the next card, or for the end of the batch. */
export async function answer(page: Page, given: 'Yes' | 'No') {
  const before = (await count(page).textContent()) ?? ''
  await button(page, given).click()
  await expect(page.getByText(before, { exact: true })).toHaveCount(0)
}

export async function send(page: Page) {
  await button(page, 'Send my answers').click()
}

/** Taps through the rest of the batch. */
export async function answerAll(page: Page, answer: 'Yes' | 'No') {
  const total = Number((await count(page).textContent())?.split(' of ')[1])
  const first = Number((await count(page).textContent())?.split(' of ')[0])
  for (let n = first; n <= total; n++) {
    await expect(count(page)).toHaveText(`${String(n)} of ${String(total)}`)
    await button(page, answer).click()
  }
}

/** Drags the card sideways by a share of its width, and down by some pixels. */
export async function drag(page: Page, share: number, down = 0, pause = 0) {
  const box = await card(page).boundingBox()
  if (!box) throw new Error('No card to drag')
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 3 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let step = 1; step <= 10; step++) {
    await page.mouse.move(from.x + (box.width * share * step) / 10, from.y + (down * step) / 10)
    if (pause) await page.waitForTimeout(pause)
  }
  await page.mouse.up()
}
