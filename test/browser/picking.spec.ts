// Saying what you are in the mood for (P2).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { startAppServer, type AppServer } from '../support/app-server.ts'
import {
  button,
  choose,
  closeAll,
  heading,
  lobby,
  picking as startNight,
  smallControls,
  title,
} from '../support/screens.ts'

let server: AppServer

test.beforeEach(async () => {
  server = await startAppServer()
})
test.afterEach(async () => {
  await server.stop()
})

async function picking(browser: Browser) {
  const phones = await lobby(browser, server)
  await button(phones.alex.page, 'Start').click()
  for (const phone of [phones.alex, phones.sam]) {
    await expect(heading(phone.page, 'What are you in the mood for?')).toBeVisible()
  }
  return phones
}

const picked = (page: Page) => page.getByRole('button', { pressed: true })

test('picking: Selecting and deselecting', async ({ browser }) => {
  const { alex, sam } = await picking(browser)
  await button(alex.page, 'Comedy').click()
  await button(alex.page, 'Heist').click()
  await button(alex.page, 'Comedy').click()
  await expect(picked(alex.page)).toHaveText(['Heist'])
  await expect(alex.page.getByText('1 picked')).toBeVisible()
  // The picks are the server's, not only the page's.
  await alex.page.reload()
  await expect(picked(alex.page)).toHaveText(['Heist'])
  await closeAll(alex, sam)
})

test('picking: Nothing picked', async ({ browser }) => {
  const { alex, sam } = await picking(browser)
  await expect(button(alex.page, 'Done')).toBeDisabled()
  await expect(alex.page.getByText('0 picked')).toBeVisible()
  await closeAll(alex, sam)
})

test('picking: First person finishes', async ({ browser }) => {
  const { alex, sam } = await picking(browser)
  await button(alex.page, 'Comedy').click()
  await button(alex.page, 'Done').click()
  await expect(alex.page.getByText('Sam is still choosing.')).toBeVisible()
  await button(alex.page, 'Change picks').click()
  await expect(picked(alex.page)).toHaveText(['Comedy'])
  await closeAll(alex, sam)
})

test('picking: Both finish', async ({ browser }) => {
  const night = await startNight(browser)
  await choose(night.alex.page, 'Comedy')
  await choose(night.sam.page, 'Thriller')
  const first = (await title(night.alex.page).textContent()) ?? ''
  await expect(title(night.sam.page)).toHaveText(first)
  await night.close()
})

test('app: Every control has a name and a 48 pixel target (picking)', async ({ browser }) => {
  const { alex, sam } = await picking(browser)
  const check = async (page: Page) => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await smallControls(page)).toEqual([])
  }
  await check(alex.page)
  await button(alex.page, 'Comedy').click()
  await button(alex.page, 'Done').click()
  await expect(alex.page.getByText('Sam is still choosing.')).toBeVisible()
  await check(alex.page)
  await closeAll(alex, sam)
})
