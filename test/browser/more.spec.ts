// Carrying on after the list, on two phones (P7).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  answer,
  button,
  choose,
  COMEDY,
  count,
  heading,
  picking,
  send,
  smallControls,
  swiping,
  THRILLER,
  type Night,
} from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const entries = (page: Page) => page.getByRole('button').filter({ hasText: 'Both said yes' })

/** Both answer the batch in front of them, saying yes at these positions, and send. */
async function finish({ alex, sam }: Night, yes: number[], samYes = yes) {
  for (const [phone, picks] of [
    [alex, yes],
    [sam, samYes],
  ] as const) {
    for (let position = 0; position < 10; position++) {
      await expect(count(phone.page)).toHaveText(`${String(position + 1)} of 10`)
      await answer(phone.page, picks.includes(position) ? 'Yes' : 'No')
    }
    await send(phone.page)
  }
}

/** Two phones looking at a list of one movie. */
async function onList(night: Night) {
  await finish(night, [0])
  for (const phone of [night.alex, night.sam]) {
    await expect(heading(phone.page, 'You matched')).toBeVisible()
  }
}

async function bothAsk({ alex, sam }: Night) {
  await button(alex.page, 'Find more').click()
  await expect(heading(sam.page, 'Find more?')).toBeVisible()
  await button(sam.page, 'Find more').click()
}

test('more-batches: Both agree', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  await bothAsk(night)
  for (const phone of [night.alex, night.sam]) {
    await expect(count(phone.page)).toHaveText('1 of 10')
  }
})

test('more-batches: Cancelled', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  const { alex, sam } = night
  await button(alex.page, 'Find more').click()
  // Said next to the button that was tapped, which may be well down the list.
  await expect(alex.page.getByText('Waiting for Sam.')).toBeInViewport()
  await expect(heading(sam.page, 'Find more?')).toBeVisible()
  await button(alex.page, 'Cancel').click()
  for (const phone of [alex, sam]) await expect(heading(phone.page, 'You matched')).toBeVisible()
  await expect(button(alex.page, 'Find more')).toBeVisible()
})

test('more-batches: Declined', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  const { alex, sam } = night
  await button(alex.page, 'Find more').click()
  await button(sam.page, 'Stay on the list').click()
  await expect(heading(sam.page, 'You matched')).toBeVisible()
  await expect(alex.page.getByText('Sam wants to stay with this list.')).toBeVisible()
})

test('more-batches: More matches', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  await bothAsk(night)
  await finish(night, [1])
  for (const phone of [night.alex, night.sam]) {
    await expect(entries(phone.page)).toHaveCount(2)
    await expect(phone.page.getByText('New', { exact: true })).toHaveCount(1)
    await expect(entries(phone.page).nth(1)).toContainText('New')
  }
})

test('more-batches: No more matches', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  await bothAsk(night)
  await finish(night, [1], [2])
  for (const phone of [night.alex, night.sam]) {
    await expect(phone.page.getByText('No new matches that time.')).toBeVisible()
    await expect(entries(phone.page)).toHaveCount(1)
    await expect(phone.page.getByText('New', { exact: true })).toHaveCount(0)
  }
})

test('movie-service: The list stays usable while more are fetched', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  const { alex, sam, tmdb } = night
  tmdb.addFault({ path: '/3/', unreachable: true })
  await bothAsk(night)
  await button(alex.page, 'Back to the list').click()
  for (const phone of [alex, sam]) await expect(entries(phone.page)).toHaveCount(1)
})

test('app: Results are announced', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  await finish(night, [0], [1])
  await expect(alex.page.getByRole('status')).toContainText('Nothing in that batch')
  await button(alex.page, 'Next batch').click()
  await button(sam.page, 'Next batch').click()
  await finish(night, [0])
  await expect(alex.page.getByRole('status')).toContainText('1 movie on your list.')
})

test('tmdb: A whole night', async ({ browser }) => {
  // The app keeps to 20 a second, and this TMDB refuses a 41st.
  night = await picking(browser, { maxPerSecond: 40 })
  const { alex, sam, tmdb } = night
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  await finish(night, [0], [1])
  await button(alex.page, 'Next batch').click()
  await button(sam.page, 'Next batch').click()
  await finish(night, [0])
  await bothAsk(night)
  await finish(night, [1])
  for (const phone of [alex, sam]) await expect(entries(phone.page)).toHaveCount(2)
  expect(tmdb.requests().filter((r) => r.status === 429)).toEqual([])
  expect(tmdb.requests().length).toBeGreaterThan(30)
})

test('app: Every control has a name and a 48 pixel target (more)', async ({ browser }) => {
  night = await swiping(browser)
  await onList(night)
  const { alex, sam } = night
  const check = async (page: Page) => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await smallControls(page)).toEqual([])
  }
  await button(alex.page, 'Find more').click()
  await expect(heading(sam.page, 'Find more?')).toBeVisible()
  await expect(button(alex.page, 'Cancel')).toBeVisible()
  await check(alex.page)
  await check(sam.page)
})
