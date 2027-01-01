// The one Super Yes, on two phones (P5).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import {
  answer,
  answerAll,
  button,
  card,
  count,
  heading,
  send,
  serverAnswers,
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
const star = (page: Page) => button(page, 'Super Yes').first()
const confirm = (page: Page) => dialog(page).getByRole('button', { name: 'Super Yes', exact: true })
const titleOf = async (page: Page) => (await title(page).textContent()) ?? ''

async function superYes(page: Page) {
  const before = (await count(page).textContent()) ?? ''
  await star(page).click()
  await confirm(page).click()
  await expect(page.getByText(before, { exact: true })).toHaveCount(0)
}

test('super-yes: Confirming', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const movie = await titleOf(page)
  await star(page).click()
  await expect(dialog(page)).toContainText(`Use your one Super Yes on “${movie}”?`)
  await expect(dialog(page)).toContainText('even if Sam says no')
  await confirm(page).click()
  await expect(dialog(page)).toBeHidden()
  await expect(count(page)).toHaveText('2 of 10')
  await expect.poll(() => serverAnswers(page)).toEqual(['super'])
})

test('super-yes: Cancelling', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const movie = await titleOf(page)
  await star(page).click()
  await button(page, 'Cancel').click()
  await expect(dialog(page)).toBeHidden()
  await expect(title(page)).toHaveText(movie)
  await expect(star(page)).toBeEnabled()
  expect(await serverAnswers(page)).toEqual([])
})

test('super-yes: Undoing a Super Yes', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const movie = await titleOf(page)
  await superYes(page)
  await expect(star(page)).toBeDisabled()
  await expect(page.getByText(`Used on ${movie}`)).toBeVisible()
  await button(page, 'Undo').click()
  await expect(title(page)).toHaveText(movie)
  await expect(star(page)).toBeEnabled()
})

test('super-yes: Later batch', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  const movie = await titleOf(alex.page)
  await superYes(alex.page)
  for (const phone of [alex, sam]) {
    await answerAll(phone.page, 'No')
    await send(phone.page)
  }
  for (const phone of [alex, sam]) await button(phone.page, 'Next batch').click()
  await expect(count(alex.page)).toHaveText('1 of 10')
  await expect(star(alex.page)).toBeDisabled()
  await expect(alex.page.getByText(`Used on ${movie}`)).toBeVisible()
  await expect(star(sam.page)).toBeEnabled()
})

test('super-yes: Super Yes and yes', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  const movie = await titleOf(alex.page)
  await superYes(alex.page)
  await answerAll(alex.page, 'No')
  await answer(sam.page, 'Yes')
  await answerAll(sam.page, 'No')
  for (const phone of [alex, sam]) await send(phone.page)
  for (const phone of [alex, sam]) await expect(heading(phone.page, 'You matched')).toBeVisible()
  const listed = (page: Page) => page.getByRole('button', { name: movie })
  await expect(listed(alex.page)).toContainText('Your Super Yes')
  await expect(listed(sam.page)).toContainText('Alex')
  await expect(listed(sam.page)).toContainText('Super Yes')
})

test('offers the Super Yes in the details too', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await button(page, 'More').click()
  await dialog(page).getByRole('button', { name: 'Super Yes', exact: true }).click()
  await page
    .getByRole('dialog', { name: /Use your one Super Yes/ })
    .getByRole('button', { name: 'Super Yes' })
    .click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(count(page)).toHaveText('2 of 10')
})

test('app: Every control has a name and a 48 pixel target (super-yes)', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const check = async () => {
    await expect(page.getByTestId('leaving-card')).toHaveCount(0)
    await expect(card(page)).toBeVisible()
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await smallControls(page)).toEqual([])
  }
  await star(page).click()
  await check()
  await confirm(page).click()
  await expect(count(page)).toHaveText('2 of 10')
  await check()
})

test('optimistic: Super Yes', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const movie = await titleOf(page)
  let refuse = () => {}
  const held = new Promise<void>((done) => (refuse = done))
  await page.route('**/api/sessions/*/actions', async (route) => {
    await held
    await route.fulfill({ status: 409, json: { error: 'super_used' } })
  })
  // Shown before the server has answered.
  await superYes(page)
  await expect(star(page)).toBeDisabled()
  refuse()
  await expect(page.getByText('That change didn’t go through.')).toBeVisible()
  await expect(title(page)).toHaveText(movie)
  await expect(star(page)).toBeEnabled()
})
