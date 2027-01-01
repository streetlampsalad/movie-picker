// Two Pixel phones against the real server, loaded as the phones will load it: plain HTTP, by a name
// that is not localhost.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { startAppServer, type AppServer } from '../support/app-server.ts'

// check.sh points movie.test at the container itself.
const HOST = 'movie.test'
let server: AppServer

test.beforeAll(async () => {
  server = await startAppServer()
})
test.afterAll(async () => {
  await server.stop()
})

const address = () => `http://${HOST}:${String(server.port)}/`

const ready = (page: Page) =>
  expect(page.getByRole('status')).toHaveText('This phone can reach the app.')

test('foundations: two phones reach the app over plain HTTP', async ({ browser }) => {
  const phones = await Promise.all([browser.newContext(), browser.newContext()])
  for (const phone of phones) {
    const page = await phone.newPage()
    await page.goto(address())
    await ready(page)
    // localhost would count as secure and hide features that a real phone does not get.
    expect(await page.evaluate(() => window.isSecureContext)).toBe(false)
    await phone.close()
  }
})

test('foundations: the page passes the accessibility scan', async ({ page }) => {
  await page.goto(address())
  await ready(page)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('foundations: nothing jumps about while the page loads', async ({ page }) => {
  await page.addInitScript(() => {
    const shifts: number[] = []
    Object.assign(window, { shifts })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        shifts.push((entry as PerformanceEntry & { value: number }).value)
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto(address())
  await ready(page)
  const total = await page.evaluate(() =>
    (window as unknown as { shifts: number[] }).shifts.reduce((a, b) => a + b, 0),
  )
  expect(total).toBeLessThanOrEqual(0.1)
})

test('foundations: the page looks as it did', async ({ page }) => {
  await page.goto(address())
  await ready(page)
  await expect(page).toHaveScreenshot('placeholder.png')
})
