// The design system in its gallery, on a phone-sized screen (D2).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { startAppServer, type AppServer } from '../support/app-server.ts'
import { startFakeTmdb } from '../support/fake-tmdb.ts'

const HOST = 'movie.test'
let server: AppServer

test.beforeAll(async () => {
  server = await startAppServer()
})
test.afterAll(async () => {
  await server.stop()
})

const STORIES = [
  'colours-and-type',
  'controls',
  'movie-card',
  'movie-card-missing-facts',
  'movie-card-no-poster',
  'movie-card-yellow-poster',
  'swipe-screen',
  'super-yes-used',
  'super-yes-dialog',
  'details-sheet',
  'match-list',
]

const address = (story = '') => `http://${HOST}:${String(server.port)}/gallery.html#${story}`

/** Opens a story and waits until its fonts, posters and poster colour are in. */
async function open(page: Page, story: string) {
  await page.goto(address(story))
  await expect(page.locator(`[data-story="${story}"]`)).toBeVisible()
  await page.waitForFunction(async () => {
    await document.fonts.ready
    return (
      [...document.images].every((image) => image.complete) &&
      !document.querySelector('[data-colour="pending"]')
    )
  })
}

test('design: The gallery lists every component', async ({ page }) => {
  await page.goto(address())
  const links = page.getByRole('navigation').getByRole('link')
  await expect(links).toHaveCount(STORIES.length)
  expect(
    await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')?.slice(1))),
  ).toEqual(STORIES)
})

for (const story of STORIES) {
  test(`design: Each component looks as it did (${story})`, async ({ page }) => {
    await open(page, story)
    await expect(page).toHaveScreenshot(`${story}.png`)
  })

  test(`design: Each component is accessible (${story})`, async ({ page }) => {
    await open(page, story)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])

    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, a[href], input')]
        .filter((el) => el.checkVisibility() && !el.closest('[inert]'))
        .map((el) => ({ el: el.outerHTML.slice(0, 80), box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 47.9 || box.height < 47.9)
        .map(({ el, box }) => `${el} is ${String(box.width)}x${String(box.height)}`),
    )
    expect(small).toEqual([])
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  })
}

const hue = (page: Page) =>
  page
    .locator('[data-colour]')
    .first()
    .evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--poster-h')))

test('design: The screen takes its colour from the poster', async ({ page }) => {
  await open(page, 'movie-card-yellow-poster')
  expect(await hue(page)).toBeGreaterThan(35)
  expect(await hue(page)).toBeLessThan(70)

  // TMDB's posters come from another address, which the browser only lets the app read with CORS.
  const tmdb = await startFakeTmdb({ publicHost: HOST })
  try {
    // Movie 100000's poster is drawn with hue (100000 * 47) % 360.
    await page.addInitScript((poster) => {
      Object.assign(window, { gallerySamples: [{ movieId: 1, title: 'Far Away', poster }] })
    }, `${tmdb.imageBase}/w500/poster-100001.jpg`)
    // A new document, so that the script above runs.
    await page.goto('about:blank')
    await open(page, 'movie-card')
    const expected = (100001 * 47) % 360
    expect(Math.abs((await hue(page)) - expected)).toBeLessThan(40)
  } finally {
    await tmdb.close()
  }
})

test('design: Nothing is written over the poster', async ({ page }) => {
  // The second card of the swipe screen is one this person added, on the screen's tightest layout.
  await open(page, 'super-yes-used')
  const card = page.getByTestId('top-card')
  const poster = await card.locator('img').boundingBox()
  const mark = await card.getByText('You added this').boundingBox()
  expect(mark?.y).toBeGreaterThanOrEqual((poster?.y ?? 0) + (poster?.height ?? 0))
})

test('design: Fonts come from the app itself', async ({ page }) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith('data:') && new URL(url).hostname !== HOST) elsewhere.push(url)
  })
  await open(page, 'swipe-screen')
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
  )
  expect(loaded.join()).toContain('Oswald')
  expect(loaded.join()).toContain('Plus Jakarta Sans')
  expect(elsewhere).toEqual([])
})

const title = (page: Page) => page.getByRole('heading', { level: 2 }).first()
const count = (page: Page) => page.getByText(/^\d+ of \d+$/)

/** Drags the card sideways by a share of its width, and down by some pixels. */
async function drag(page: Page, share: number, down = 0, pause = 0) {
  const box = await page.getByTestId('top-card').boundingBox()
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

test('design: Only a long or quick sideways drag answers', async ({ page }) => {
  await open(page, 'swipe-screen')
  await drag(page, 0.1, 0, 80)
  await drag(page, 0, 300)
  await expect(count(page)).toHaveText('1 of 5')
  await drag(page, 0.5)
  await expect(count(page)).toHaveText('2 of 5')
  await drag(page, -0.5)
  await expect(count(page)).toHaveText('3 of 5')
  await expect(page.getByTestId('answers')).toHaveText('yes no')
})

test('design: Buttons answer and undo brings the card back', async ({ page }) => {
  await open(page, 'swipe-screen')
  const first = (await title(page).textContent()) ?? ''
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await page.getByRole('button', { name: 'No', exact: true }).click()
  await expect(page.getByTestId('answers')).toHaveText('yes no')
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(title(page)).toHaveText(first)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('design: Super Yes asks first and is then used up', async ({ page }) => {
  await open(page, 'swipe-screen')
  const first = (await title(page).textContent()) ?? ''
  const superYes = page.getByRole('button', { name: 'Super Yes', exact: true })
  await superYes.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(count(page)).toHaveText('1 of 5')
  await superYes.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Super Yes' }).click()
  await expect(count(page)).toHaveText('2 of 5')
  await expect(superYes).toBeDisabled()
  await expect(superYes).toHaveAccessibleDescription(`Used on ${first}`)
})

test('design: Details open and close without answering', async ({ page }) => {
  await open(page, 'swipe-screen')
  const first = (await title(page).textContent()) ?? ''
  await page.getByRole('button', { name: 'More' }).click()
  await expect(page.getByRole('dialog')).toContainText('Director')
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(title(page)).toHaveText(first)
  await expect(count(page)).toHaveText('1 of 5')
})

test('design: Reduced motion fades the card without moving it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, 'swipe-screen')
  // Watch where the leaving card goes, frame by frame.
  await page.evaluate(() => {
    const card = document.querySelector('[data-testid="top-card"]')!
    const start = card.getBoundingClientRect().x
    const seen = { moved: 0, faded: false }
    const look = () => {
      if (!card.isConnected) return
      seen.moved = Math.max(seen.moved, Math.abs(card.getBoundingClientRect().x - start))
      seen.faded ||= Number(getComputedStyle(card).opacity) < 1
      requestAnimationFrame(look)
    }
    Object.assign(window, { seen })
    look()
  })
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(count(page)).toHaveText('2 of 5')
  await expect(page.locator('[data-testid="leaving-card"]')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { seen: object }).seen)).toEqual({
    moved: 0,
    faded: true,
  })
})
