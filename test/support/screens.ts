// Steps that the browser tests share: two phones, loaded as real phones load the app, over plain
// HTTP by a name that is not localhost.
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import type { AppServer } from './app-server.ts'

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
    [...document.querySelectorAll<HTMLElement>('button, a[href], input')]
      .filter((el) => el.checkVisibility() && !el.closest('[inert]'))
      // A hidden radio button is pressed by its label.
      .map((el) => (el instanceof HTMLInputElement && el.type === 'radio' ? el.labels![0]! : el))
      .map((el) => ({ el: el.outerHTML.slice(0, 80), box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 47.9 || box.height < 47.9)
      .map(({ el, box }) => `${el} is ${String(box.width)}x${String(box.height)}`),
  )
}
