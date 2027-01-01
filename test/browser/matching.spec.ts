// The end of a batch: no match yet, or the shared list (P4).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  answer,
  answerAll,
  button,
  card,
  choose,
  count,
  heading,
  send,
  smallControls,
  swiping,
  title,
  type Night,
} from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const dialog = (page: Page) => page.getByRole('dialog')
/** A movie on the list, which is a button named by what it shows. */
const entry = (page: Page, movie: string) => page.getByRole('button', { name: movie })
const entries = (page: Page) => page.getByRole('button').filter({ hasText: 'Both said yes' })

/** Both see the same batch. Each says yes to the movies at these positions, then sends. */
async function finish(night: Night, alex: number[], sam: number[]) {
  const titles: string[] = []
  for (const [phone, yes] of [
    [night.alex, alex],
    [night.sam, sam],
  ] as const) {
    for (let position = 0; position < 10; position++) {
      await expect(count(phone.page)).toHaveText(`${String(position + 1)} of 10`)
      titles[position] = (await title(phone.page).textContent()) ?? ''
      await answer(phone.page, yes.includes(position) ? 'Yes' : 'No')
    }
    await send(phone.page)
  }
  return titles
}

test('results: Both send', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  await answerAll(alex.page, 'Yes')
  await send(alex.page)
  await expect(heading(alex.page, 'Sent')).toBeVisible()
  await answerAll(sam.page, 'Yes')
  await send(sam.page)
  for (const phone of [alex, sam]) {
    await expect(heading(phone.page, 'You matched')).toBeVisible()
    await expect(entries(phone.page)).toHaveCount(10)
  }
})

test('results: No shared yes', async ({ browser }) => {
  night = await swiping(browser)
  const titles = await finish(night, [0], [1])
  for (const phone of [night.alex, night.sam]) {
    await expect(heading(phone.page, 'No match yet')).toBeVisible()
    await expect(button(phone.page, 'Next batch')).toBeVisible()
    await expect(button(phone.page, 'Change picks')).toBeVisible()
    for (const movie of titles) await expect(phone.page.getByText(movie)).toHaveCount(0)
  }
})

test('results: Both ready for the next batch', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  const first = await finish(night, [0], [1])
  await button(alex.page, 'Next batch').click()
  await expect(alex.page.getByText('Waiting for Sam.')).toBeVisible()
  await expect(sam.page.getByText('Alex is ready for the next batch.')).toBeVisible()
  await button(sam.page, 'Next batch').click()
  for (const phone of [alex, sam]) await expect(count(phone.page)).toHaveText('1 of 10')
  const shown = (await title(alex.page).textContent()) ?? ''
  await expect(title(sam.page)).toHaveText(shown)
  expect(first).not.toContain(shown)
})

test('results: One person changes picks', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  await finish(night, [0], [1])
  await button(sam.page, 'Change picks').click()
  await button(alex.page, 'Next batch').click()
  await expect(alex.page.getByText('Sam is still choosing.')).toBeVisible()
  await choose(sam.page, 'Thriller', 'Horror')
  for (const phone of [alex, sam]) await expect(card(phone.page)).toBeVisible()
  await expect(count(alex.page)).toHaveText('1 of 10')
})

test('results: One match', async ({ browser }) => {
  night = await swiping(browser)
  const titles = await finish(night, [0, 2], [2, 3])
  for (const phone of [night.alex, night.sam]) {
    await expect(entries(phone.page)).toHaveCount(1)
    await expect(entry(phone.page, titles[2]!)).toBeVisible()
    await expect(phone.page.getByText(titles[0]!)).toHaveCount(0)
  }
})

test('results: Looking at a match', async ({ browser }) => {
  night = await swiping(browser)
  const titles = await finish(night, [2], [2])
  const { page } = night.alex
  await entry(page, titles[2]!).click()
  await expect(dialog(page).getByRole('heading', { name: titles[2]! })).toBeVisible()
  await expect(dialog(page)).toContainText('A Director')
  await button(page, 'Close').click()
  await expect(dialog(page)).toBeHidden()
  await expect(heading(page, 'You matched')).toBeVisible()
})

test('results: Reloading on the list', async ({ browser }) => {
  night = await swiping(browser)
  await finish(night, [2, 5], [2, 5])
  const { page } = night.alex
  await expect(entries(page)).toHaveCount(2)
  const before = await entries(page).allTextContents()
  await page.reload()
  await expect(entries(page)).toHaveCount(2)
  expect(await entries(page).allTextContents()).toEqual(before)
})

test('movie-service: TMDB goes down mid batch', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam, tmdb } = night
  await answer(alex.page, 'Yes')
  await tmdb.close()
  night.tmdb.close = () => Promise.resolve()
  for (const phone of [alex, sam]) {
    await answerAll(phone.page, 'Yes')
    await send(phone.page)
  }
  for (const phone of [alex, sam]) {
    await expect(heading(phone.page, 'You matched')).toBeVisible()
    await expect(entries(phone.page)).toHaveCount(10)
  }
})

test('optimistic: Ended session', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  const actions = '**/api/sessions/*/actions'
  await alex.page.route(actions, (route) => route.abort())
  await answer(alex.page, 'Yes')
  await answer(alex.page, 'No')
  await button(sam.page, 'Menu').click()
  await button(sam.page, 'Start over').click()
  await button(sam.page, 'Start over').click()
  await expect(heading(alex.page, 'Movie Picker')).toBeVisible()
  await alex.page.unroute(actions)
  await expect(alex.page.getByText('Reconnecting…')).toHaveCount(0, { timeout: 15_000 })
  await expect(alex.page.getByText('That change didn’t go through.')).toHaveCount(0)
  expect(await alex.page.evaluate(() => localStorage.getItem('mp.pending'))).toBe('[]')
})

test('app: Every control has a name and a 48 pixel target (results)', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  const check = async (page: Page) => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await smallControls(page)).toEqual([])
  }
  await finish(night, [0], [1])
  await expect(heading(alex.page, 'No match yet')).toBeVisible()
  await check(alex.page)
  await button(alex.page, 'Next batch').click()
  await button(sam.page, 'Next batch').click()
  await finish(night, [0, 1], [0, 1])
  await expect(heading(alex.page, 'You matched')).toBeVisible()
  await check(alex.page)
})
