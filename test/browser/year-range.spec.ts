// Choosing release years, on two phones.
import { expect, test, type Page } from '@playwright/test'
import { button, choose, picking, type Night } from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const from = (page: Page) => page.getByRole('combobox', { name: 'From' })
const to = (page: Page) => page.getByRole('combobox', { name: 'To' })
/** What each list shows. An empty value is "Any". */
async function expectRange(page: Page, first: string, last: string) {
  await expect(from(page)).toHaveValue(first)
  await expect(to(page)).toHaveValue(last)
}

test('year-range: Any year to start with', async ({ browser }) => {
  night = await picking(browser)
  for (const { page } of [night.alex, night.sam]) {
    await expectRange(page, '', '')
    await expect(from(page).locator('option:checked')).toHaveText('Any')
    await expect(to(page).locator('option:checked')).toHaveText('Any')
  }
})

test('year-range: Set on one phone', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await from(alex.page).selectOption('2000')
  await to(alex.page).selectOption('2010')
  await expectRange(sam.page, '2000', '2010')
})

test('year-range: Ends that would cross', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await from(alex.page).selectOption('2000')
  await to(alex.page).selectOption('2010')
  await expectRange(sam.page, '2000', '2010')
  await from(sam.page).selectOption('2015')
  await expectRange(sam.page, '2015', '2015')
  await expectRange(alex.page, '2015', '2015')
})

test('year-range: Changed after one person has finished', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await choose(alex.page, 'Comedy')
  await expect(alex.page.getByText('Movies from any year.')).toBeVisible()
  await from(sam.page).selectOption('2000')
  await expect(alex.page.getByText('Movies from 2000 onwards.')).toBeVisible()
  await to(sam.page).selectOption('2010')
  await expect(alex.page.getByText('Movies from 2000 to 2010.')).toBeVisible()
  await button(alex.page, 'Change picks').click()
  await expectRange(alex.page, '2000', '2010')
})
