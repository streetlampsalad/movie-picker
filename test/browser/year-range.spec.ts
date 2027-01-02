// Choosing decades, on two phones.
import { expect, test, type Page } from '@playwright/test'
import { button, choose, picking, type Night } from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const pills = (page: Page) => page.getByRole('group', { name: 'Decades' }).getByRole('button')
const on = (page: Page) =>
  page.getByRole('group', { name: 'Decades' }).getByRole('button', { pressed: true })

test('year-range: Any year to start with', async ({ browser }) => {
  night = await picking(browser)
  for (const { page } of [night.alex, night.sam]) {
    await expect(pills(page)).toHaveText([
      '2020s',
      '2010s',
      '2000s',
      '1990s',
      '1980s',
      '1970s',
      '1960s',
      '1950s',
      'Older',
    ])
    await expect(on(page)).toHaveCount(0)
  }
})

test('year-range: Set on one phone', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await button(alex.page, '1990s').click()
  await expect(on(sam.page)).toHaveText(['1990s'])
})

test('year-range: Turned off again', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await button(alex.page, '1990s').click()
  await expect(on(sam.page)).toHaveText(['1990s'])
  await button(sam.page, '1990s').click()
  await expect(on(sam.page)).toHaveCount(0)
  await expect(on(alex.page)).toHaveCount(0)
})

test('year-range: Changed after one person has finished', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await choose(alex.page, 'Comedy')
  await expect(alex.page.getByText('Movies from any year.')).toBeVisible()
  await button(sam.page, '2000s').click()
  await expect(alex.page.getByText('Movies from the 2000s.')).toBeVisible()
  await button(sam.page, 'Older').click()
  await button(sam.page, '1990s').click()
  await expect(
    alex.page.getByText('Movies from before 1950, the 1990s and the 2000s.'),
  ).toBeVisible()
  await button(alex.page, 'Change picks').click()
  await expect(on(alex.page)).toHaveText(['2000s', '1990s', 'Older'])
})
