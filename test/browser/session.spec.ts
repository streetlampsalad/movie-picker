// Two phones getting into one session and staying in step (P1).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { startAppServer, type AppServer } from '../support/app-server.ts'
import {
  address,
  button,
  closeAll,
  heading,
  join,
  lobby,
  openPhone,
  smallControls,
  start,
} from '../support/screens.ts'

let server: AppServer

// Each test has its own server, as there is only one session at a time.
test.beforeEach(async () => {
  server = await startAppServer()
})
test.afterEach(async () => {
  await server.stop()
})

const people = (page: Page) => page.getByRole('listitem')
const size = (page: Page, n: 10 | 20) => page.getByRole('radio', { name: String(n) })
const dialog = (page: Page) => page.getByRole('dialog')

async function startOver(page: Page, choice: 'Start over' | 'Cancel') {
  await button(page, 'Menu').click()
  await button(page, 'Start over').click()
  await expect(heading(page, 'Start over?')).toBeVisible()
  await dialog(page).getByRole('button', { name: choice, exact: true }).click()
}

test('session: Starting a session', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await start(alex.page, 'Alex')
  await expect(people(alex.page)).toHaveText(['Alex (you)', 'Waiting for the second person…'])
  await closeAll(alex)
})

test('session: Returning on another night', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await start(alex.page, 'Alex')
  await startOver(alex.page, 'Start over')
  // The dialog steps back in history as it closes, which would cancel a reload made too soon.
  await expect(button(alex.page, 'Start a session')).toBeVisible()
  await expect.poll(() => alex.page.evaluate(() => history.state as unknown)).toBeNull()
  await alex.page.reload()
  await expect(button(alex.page, 'Start a session')).toBeVisible()
  await expect(alex.page.getByRole('textbox', { name: 'Your name' })).toHaveCount(0)
  await button(alex.page, 'Start a session').click()
  await expect(people(alex.page).first()).toHaveText('Alex (you)')
  await closeAll(alex)
})

test('session: Second phone joins', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  // Sam has the app open before Alex starts, and neither reloads.
  const sam = await openPhone(browser, server)
  await start(alex.page, 'Alex')
  await join(sam.page, 'Sam', 'Alex')
  await expect(people(alex.page)).toHaveText(['Alex (you)', 'Sam'])
  await expect(people(sam.page)).toHaveText(['Sam (you)', 'Alex'])
  await closeAll(alex, sam)
})

test('session: Third phone', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  const kim = await openPhone(browser, server)
  await expect(kim.page.getByText('Two people are already in a session.')).toBeVisible()
  await expect(button(kim.page, 'Join Alex’s session')).toHaveCount(0)
  await expect(button(kim.page, 'Start a new session')).toBeVisible()
  await closeAll(alex, sam, kim)
})

test('session: Third phone replaces the session', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  const kim = await openPhone(browser, server)
  await kim.page.getByRole('textbox', { name: 'Your name' }).fill('Kim')
  await button(kim.page, 'Start a new session').click()
  await dialog(kim.page).getByRole('button', { name: 'Start new', exact: true }).click()
  await expect(people(kim.page).first()).toHaveText('Kim (you)')
  for (const phone of [alex, sam]) {
    await expect(phone.page.getByText('A new session was started on another phone')).toBeVisible()
    await button(phone.page, 'OK').click()
    await expect(phone.page.getByText('A new session was started on another phone')).toHaveCount(0)
  }
  // Once read, it stays read.
  await alex.page.reload()
  await expect(heading(alex.page, 'Movie Picker')).toBeVisible()
  await expect(alex.page.getByText('A new session was started on another phone')).toHaveCount(0)
  await closeAll(alex, sam, kim)
})

test('session: Waiting for the second person', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await start(alex.page, 'Alex')
  await expect(alex.page.getByRole('img', { name: 'QR code for the app’s address' })).toBeVisible()
  await expect(alex.page.getByText(address(server).replace(/\/$/, ''))).toBeVisible()
  await expect(button(alex.page, 'Start')).toBeDisabled()
  await closeAll(alex)
})

test('session: Changing the batch size', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  await expect(size(alex.page, 10)).toBeChecked()
  await sam.page.getByText('20', { exact: true }).click()
  await expect(size(sam.page, 20)).toBeChecked()
  await expect(size(alex.page, 20)).toBeChecked()
  await closeAll(alex, sam)
})

for (const who of ['Alex', 'Sam'] as const) {
  test(`session: Either person starts (${who})`, async ({ browser }) => {
    const { alex, sam } = await lobby(browser, server)
    await button((who === 'Alex' ? alex : sam).page, 'Start').click()
    for (const phone of [alex, sam]) {
      await expect(heading(phone.page, 'What are you in the mood for?')).toBeVisible()
    }
    await closeAll(alex, sam)
  })
}

test('session: App restarted on the computer', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  await sam.page.getByText('20', { exact: true }).click()
  await expect(size(alex.page, 20)).toBeChecked()
  await server.restart()
  await expect(alex.page.getByText('Reconnecting…')).toHaveCount(0)
  await alex.page.reload()
  for (const phone of [alex, sam]) await expect(size(phone.page, 20)).toBeChecked()
  // The phones are still joined to the same session.
  await button(sam.page, 'Start').click()
  await expect(heading(alex.page, 'What are you in the mood for?')).toBeVisible()
  await closeAll(alex, sam)
})

test('speed: State restored after reconnecting', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  await server.down()
  await expect(alex.page.getByText('Reconnecting…')).toBeVisible({ timeout: 15_000 })
  await server.up()
  await expect(alex.page.getByText('Reconnecting…')).toHaveCount(0, { timeout: 2000 })
  await closeAll(alex, sam)
})

test('session: One person starts over', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  await startOver(alex.page, 'Start over')
  for (const phone of [alex, sam]) {
    await expect(button(phone.page, 'Start a session')).toBeVisible()
  }
  await closeAll(alex, sam)
})

test('session: Cancelling start over', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  const sent: string[] = []
  alex.page.on('request', (request) => {
    if (request.method() !== 'GET') sent.push(request.url())
  })
  await startOver(alex.page, 'Cancel')
  await expect(dialog(alex.page)).toBeHidden()
  await expect(heading(alex.page, 'Who’s in')).toBeVisible()
  expect(sent).toEqual([])
  await closeAll(alex, sam)
})

test('optimistic: Offline then online', async ({ browser }) => {
  const { alex, sam } = await lobby(browser, server)
  await sam.context.setOffline(true)
  await sam.page.getByText('20', { exact: true }).click()
  // Shown at once, held, then delivered.
  await expect(size(sam.page, 20)).toBeChecked()
  await expect(sam.page.getByText('Reconnecting…')).toBeVisible()
  await sam.context.setOffline(false)
  await expect(size(alex.page, 20)).toBeChecked({ timeout: 10_000 })
  await expect(sam.page.getByText('Reconnecting…')).toHaveCount(0, { timeout: 10_000 })
  await closeAll(alex, sam)
})

test('app: Opening the app', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await expect(heading(alex.page, 'Movie Picker')).toBeVisible()
  await expect(button(alex.page, 'Start a session')).toBeVisible()
  // localhost would count as secure and hide features that a real phone does not get.
  expect(await alex.page.evaluate(() => window.isSecureContext)).toBe(false)
  await closeAll(alex)
})

test('app: Back with nothing open', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await alex.page.goto('about:blank')
  await alex.page.goto(address(server))
  await start(alex.page, 'Alex')
  await alex.page.goBack()
  await alex.page.goForward()
  await expect(heading(alex.page, 'Who’s in')).toBeVisible()
  await closeAll(alex)
})

test('app: Back closes a dialog and stays in the session', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await start(alex.page, 'Alex')
  await button(alex.page, 'Menu').click()
  await button(alex.page, 'Start over').click()
  await alex.page.goBack()
  await expect(dialog(alex.page)).toBeHidden()
  await expect(heading(alex.page, 'Who’s in')).toBeVisible()
  await closeAll(alex)
})

const NOTICE = 'This product uses the TMDB API but is not endorsed or certified by TMDB.'

test('app: Opening About', async ({ browser }) => {
  const alex = await openPhone(browser, server)
  await button(alex.page, 'About').click()
  await expect(dialog(alex.page)).toContainText(NOTICE)
  const logo = dialog(alex.page).getByRole('img', { name: 'The Movie Database (TMDB)' })
  await expect(logo).toBeVisible()
  // Drawn, and not a broken picture with the right name.
  await expect(logo).toHaveJSProperty('complete', true)
  await expect(logo).not.toHaveJSProperty('naturalWidth', 0)
  await dialog(alex.page).getByRole('button', { name: 'Close' }).click()
  await start(alex.page, 'Alex')
  await button(alex.page, 'Menu').click()
  await button(alex.page, 'About').click()
  await expect(dialog(alex.page)).toContainText(NOTICE)
  await closeAll(alex)
})

test('app: Every control has a name and a 48 pixel target', async ({ browser }) => {
  const check = async (page: Page) => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await smallControls(page)).toEqual([])
  }
  const alex = await openPhone(browser, server)
  await check(alex.page)
  await button(alex.page, 'About').click()
  await check(alex.page)
  await dialog(alex.page).getByRole('button', { name: 'Close' }).click()
  await start(alex.page, 'Alex')
  await check(alex.page)
  await button(alex.page, 'Menu').click()
  await check(alex.page)
  await button(alex.page, 'Start over').click()
  await check(alex.page)
  const sam = await openPhone(browser, server)
  await check(sam.page)
  await closeAll(alex, sam)
})
