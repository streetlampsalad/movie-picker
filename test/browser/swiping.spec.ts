// The shared deck on two phones (P3).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { EDGE, MOVIES, type FakeMovie } from '../support/movies.ts'
import {
  address,
  answerAll,
  button,
  card,
  choose,
  COMEDY,
  count,
  drag,
  heading,
  picking,
  serverAnswers,
  serverView,
  smallControls,
  swiping,
  THRILLER,
  title,
  type Night,
} from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const dialog = (page: Page) => page.getByRole('dialog')
const ACTIONS = '**/api/sessions/*/actions'
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Just these movies, filed under Comedy so that both picks find them. */
const only = (...ids: number[]): FakeMovie[] =>
  MOVIES.filter((m) => ids.includes(m.id)).map((m) => ({ ...m, genre_ids: [35, 53] }))

test('deck: Comparing phones', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  await expect(count(alex.page)).toHaveText('1 of 10')
  for (let n = 0; n < 3; n++) {
    const shown = (await title(alex.page).textContent()) ?? ''
    await expect(title(sam.page)).toHaveText(shown)
    await button(alex.page, 'Yes').click()
    await button(sam.page, 'No').click()
    await expect(count(alex.page)).toHaveText(`${String(n + 2)} of 10`)
    await expect(count(sam.page)).toHaveText(`${String(n + 2)} of 10`)
  }
})

test('deck: None left', async ({ browser }) => {
  night = await picking(browser, { movies: [] })
  const { alex, sam } = night
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  for (const phone of [alex, sam]) {
    await expect(phone.page.getByText('There are no more movies for these picks.')).toBeVisible()
    await expect(button(phone.page, 'Done')).toBeEnabled()
  }
})

test('swiping: Long description', async ({ browser }) => {
  night = await swiping(browser, { movies: only(EDGE.longDescription) })
  const { page } = night.alex
  await expect(button(page, 'More')).toBeVisible()
  const blurb = card(page).getByText(/This made-up description/)
  expect(await blurb.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
  const poster = await card(page).locator('img').boundingBox()
  const size = page.viewportSize()!
  expect(poster!.y).toBeGreaterThanOrEqual(0)
  expect(poster!.y + poster!.height).toBeLessThanOrEqual(size.height)
})

test('swiping: Missing fact', async ({ browser }) => {
  night = await swiping(browser, { movies: only(EDGE.noCertification) })
  await expect(card(night.alex.page).getByText('2015 · 1h 40m · Comedy')).toBeVisible()
})

test('swiping: Swipe right', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const first = (await title(page).textContent()) ?? ''
  await drag(page, 0.5)
  await expect(count(page)).toHaveText('2 of 10')
  await expect(title(page)).not.toHaveText(first)
  await expect.poll(() => serverAnswers(page)).toEqual(['yes'])
})

test('swiping: Swipe left', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await drag(page, -0.5)
  await expect(count(page)).toHaveText('2 of 10')
  await expect.poll(() => serverAnswers(page)).toEqual(['no'])
})

for (const [name, share, down, pause] of [
  ['swiping: Short drag', 0.1, 0, 80],
  ['swiping: Vertical drag', 0, 300, 0],
  ['swiping: Vertical drag', 0, -300, 0],
] as const) {
  test(`${name}${down < 0 ? ' upwards' : ''}`, async ({ browser }) => {
    night = await swiping(browser)
    const { page } = night.alex
    await drag(page, share, down, pause)
    await page.waitForTimeout(300)
    await expect(count(page)).toHaveText('1 of 10')
    expect(await serverAnswers(page)).toEqual([])
  })
}

test('swiping: First card', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const hint = page.getByText('Swipe right for yes, left for no.')
  await expect(hint).toBeVisible()
  await page.reload()
  await expect(card(page)).toBeVisible()
  await expect(hint).toHaveCount(0)
})

test('swiping: Answering with a button', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('2 of 10')
  await expect.poll(() => serverAnswers(page)).toEqual(['yes'])
})

test('swiping: Reading and closing', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const first = (await title(page).textContent()) ?? ''
  await button(page, 'More').click()
  await expect(dialog(page)).toContainText('A Director')
  await expect(dialog(page)).toContainText('Actor 1')
  await expect(dialog(page)).toContainText('/ 10')
  await expect(dialog(page).getByRole('link', { name: 'Watch trailer' })).toHaveAttribute(
    'href',
    /^https:\/\/www\.youtube\.com\/watch\?v=trailer-\d+$/,
  )
  await button(page, 'Close').click()
  await expect(dialog(page)).toBeHidden()
  await expect(title(page)).toHaveText(first)
  expect(await serverAnswers(page)).toEqual([])
})

test('swiping: Answering from the details', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await button(page, 'More').click()
  await dialog(page).getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(dialog(page)).toBeHidden()
  await expect(count(page)).toHaveText('2 of 10')
})

test('swiping: Undo twice', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('2 of 10')
  const second = (await title(page).textContent()) ?? ''
  await button(page, 'No').click()
  await expect(count(page)).toHaveText('3 of 10')
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('4 of 10')
  await button(page, 'Undo').click()
  await expect(count(page)).toHaveText('3 of 10')
  await button(page, 'Undo').click()
  await expect(title(page)).toHaveText(second)
  await expect.poll(() => serverAnswers(page)).toEqual(['yes'])
})

test('swiping: Last movie', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await answerAll(page, 'Yes')
  await expect(button(page, 'Send my answers')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(count(page)).toHaveText('10 of 10')
})

test('swiping: Waiting for the other person', async ({ browser }) => {
  night = await swiping(browser)
  const { alex, sam } = night
  for (let n = 2; n <= 7; n++) {
    await button(sam.page, 'Yes').click()
    await expect(count(sam.page)).toHaveText(`${String(n)} of 10`)
  }
  await answerAll(alex.page, 'No')
  await button(alex.page, 'Send my answers').click()
  await expect(alex.page.getByText('Sam is on 7 of 10.')).toBeVisible()
})

test('swiping: Fast swiping never waits for a poster', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam, tmdb } = night
  const posters = new Set<string>()
  alex.page.on('request', (request) => {
    if (request.url().includes('/t/p/w500/') || request.url().includes('/t/p/w780/')) {
      posters.add(request.url())
    }
  })
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  await expect(card(alex.page)).toBeVisible()
  // All ten were asked for before the first card was shown.
  expect(posters.size).toBe(10)

  // With TMDB gone, only what the phone already holds can be drawn.
  await tmdb.close()
  night.tmdb.close = () => Promise.resolve()
  await alex.page.evaluate(() => {
    const ready: boolean[] = []
    const seen = new WeakSet<Element>()
    Object.assign(window, { ready })
    // Only the cards that arrive from here on are counted.
    const showing = document.querySelector('[data-testid="top-card"]')
    if (showing) seen.add(showing)
    new MutationObserver(() => {
      const top = document.querySelector('[data-testid="top-card"]')
      if (!top || seen.has(top)) return
      seen.add(top)
      requestAnimationFrame(() => {
        const image = top.querySelector('img')
        ready.push(Boolean(image?.complete && image.naturalWidth > 0))
      })
    }).observe(document.body, { childList: true, subtree: true })
  })
  await answerAll(alex.page, 'Yes')
  expect(await alex.page.evaluate(() => (window as unknown as { ready: boolean[] }).ready)).toEqual(
    Array.from({ length: 9 }, () => true),
  )
})

test('swiping: A poster that is slow to load', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  let held = false
  // One poster never arrives.
  await alex.page.route(/\/t\/p\/w(500|780)\//, async (route) => {
    if (held) return route.continue()
    held = true
  })
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  await expect(card(sam.page)).toBeVisible()
  await expect(heading(alex.page, 'Getting movies')).toBeVisible()
  await expect(card(alex.page)).toBeVisible({ timeout: 12_000 })
})

test('movie-service: Poster does not load', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await alex.page.route('**/t/p/**', (route) => route.abort())
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  const shown = (await title(alex.page).textContent()) ?? ''
  await expect(card(alex.page).locator('img')).toHaveCount(0)
  await expect(card(alex.page).getByText(shown)).toHaveCount(2)
  await button(alex.page, 'Yes').click()
  await expect(count(alex.page)).toHaveText('2 of 10')
})

test('movie-service: Details not available', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  night.tmdb.addFault({ path: '/3/movie/', status: 500 })
  await button(page, 'More').click()
  await expect(dialog(page).getByText('More details are unavailable right now.')).toBeVisible()
  await expect(dialog(page)).toContainText('/ 10')
  await dialog(page).getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(count(page)).toHaveText('2 of 10')
})

test('movie-service: Limited for a few seconds', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam, tmdb } = night
  tmdb.addFault({ path: '/3/', status: 429, retryAfter: '5', times: 1 })
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  // Part way through the wait, the words have not changed.
  await alex.page.waitForTimeout(3000)
  for (const phone of [alex, sam]) {
    await expect(heading(phone.page, 'Getting movies')).toBeVisible()
  }
  for (const phone of [alex, sam]) await expect(card(phone.page)).toBeVisible({ timeout: 10_000 })
})

test('movie-service: Unreachable, then back', async ({ browser }) => {
  night = await picking(browser, { env: { GIVE_UP_NOTICE_MS: '1000' } })
  const { alex, sam, tmdb } = night
  tmdb.addFault({ path: '/3/', unreachable: true })
  await choose(alex.page, COMEDY)
  await choose(sam.page, THRILLER)
  for (const phone of [alex, sam]) {
    await expect(heading(phone.page, 'Can’t reach TMDB')).toBeVisible()
  }
  tmdb.reset()
  await button(alex.page, 'Try again').click()
  for (const phone of [alex, sam]) await expect(card(phone.page)).toBeVisible({ timeout: 10_000 })
})

test('session: Phone locked part way through a batch', async ({ browser }) => {
  night = await swiping(browser)
  const { sam, server } = night
  for (const answer of ['Yes', 'No', 'Yes']) await button(sam.page, answer).click()
  await expect(count(sam.page)).toHaveText('4 of 10')
  const fourth = (await title(sam.page).textContent()) ?? ''
  await expect.poll(() => serverAnswers(sam.page)).toEqual(['yes', 'no', 'yes'])
  await sam.page.close()
  const again = await sam.context.newPage()
  await again.goto(address(server))
  await expect(count(again)).toHaveText('4 of 10')
  await expect(title(again)).toHaveText(fourth)
  expect(await serverAnswers(again)).toEqual(['yes', 'no', 'yes'])
})

test('session: Answering while disconnected', async ({ browser }) => {
  night = await swiping(browser)
  const { sam, alex } = night
  await sam.context.setOffline(true)
  await button(sam.page, 'Yes').click()
  await expect(count(sam.page)).toHaveText('2 of 10')
  await expect(sam.page.getByText('Reconnecting…')).toBeVisible()
  await sam.context.setOffline(false)
  await expect(sam.page.getByText('Reconnecting…')).toHaveCount(0, { timeout: 10_000 })
  await expect.poll(async () => (await serverView(alex.page)).session?.partner?.answered).toBe(1)
})

test('app: Back with details open', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const first = (await title(page).textContent()) ?? ''
  await button(page, 'More').click()
  await expect(dialog(page)).toBeVisible()
  await page.goBack()
  await expect(dialog(page)).toBeHidden()
  await expect(title(page)).toHaveText(first)
})

test('app: Pulling down', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  for (const element of ['html', 'body']) {
    await expect(page.locator(element)).toHaveCSS('overscroll-behavior', 'contain')
  }
  await page.evaluate(() => Object.assign(window, { stillHere: true }))
  await drag(page, 0, 500)
  expect(await page.evaluate(() => (window as unknown as { stillHere?: boolean }).stillHere)).toBe(
    true,
  )
})

test('app: Reduced motion', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(card(page)).toBeVisible()
  await page.evaluate(() => {
    const top = document.querySelector('[data-testid="top-card"]')!
    const start = top.getBoundingClientRect().x
    const seen = { moved: 0, faded: false }
    const look = () => {
      if (!top.isConnected) return
      seen.moved = Math.max(seen.moved, Math.abs(top.getBoundingClientRect().x - start))
      seen.faded ||= Number(getComputedStyle(top).opacity) < 1
      requestAnimationFrame(look)
    }
    Object.assign(window, { seen })
    look()
  })
  await button(page, 'Yes').click()
  // The next card first: before it, there is no leaving card to wait for.
  await expect(count(page)).toHaveText('2 of 10')
  await expect(page.getByTestId('leaving-card')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { seen: object }).seen)).toEqual({
    moved: 0,
    faded: true,
  })
})

test('app: Screen reader on a new movie', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const live = page.locator('p[aria-live="polite"].visually-hidden')
  await expect(live).toHaveText((await title(page).textContent()) ?? '')
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('2 of 10')
  await expect(live).toHaveText((await title(page).textContent()) ?? '')
})

test('optimistic: Next card at once', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await page.route(ACTIONS, async (route) => {
    await wait(3000)
    await route.continue()
  })
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('2 of 10', { timeout: 1000 })
  expect(await serverAnswers(page)).toEqual([])
})

test('optimistic: Failed save', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  let failed = false
  await page.route(ACTIONS, async (route) => {
    if (failed) return route.continue()
    failed = true
    await route.fulfill({ status: 500, body: 'broken' })
  })
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('2 of 10')
  await expect.poll(() => serverAnswers(page)).toEqual(['yes'])
  await expect(count(page)).toHaveText('2 of 10')
})

test('optimistic: Refused save', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await page.route(ACTIONS, (route) =>
    route.fulfill({ status: 409, contentType: 'application/json', body: '{"error":"no"}' }),
  )
  await button(page, 'Yes').click()
  await expect(page.getByText('That change didn’t go through.')).toBeVisible()
  await expect(count(page)).toHaveText('1 of 10')
})

test('optimistic: Fast undo', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  let first = true
  await page.route(ACTIONS, async (route) => {
    if (first) {
      first = false
      await wait(1000)
    }
    await route.continue()
  })
  const lastSeq = async () => (await serverView(page)).session?.me.lastSeq ?? 0
  const before = await lastSeq()
  await button(page, 'Yes').click()
  await expect(count(page)).toHaveText('2 of 10')
  await button(page, 'Undo').click()
  await expect(count(page)).toHaveText('1 of 10')
  // Both reach the server, the answer and then taking it back.
  await expect.poll(lastSeq, { timeout: 10_000 }).toBe(before + 2)
  expect(await serverAnswers(page)).toEqual([])
})

test('optimistic: Reload with unsent answers', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await page.route(ACTIONS, (route) => route.abort())
  for (const [answer, shown] of [
    ['Yes', '2 of 10'],
    ['No', '3 of 10'],
    ['Yes', '4 of 10'],
  ] as const) {
    await button(page, answer).click()
    await expect(count(page)).toHaveText(shown)
  }
  await page.unroute(ACTIONS)
  await page.reload()
  await expect.poll(() => serverAnswers(page), { timeout: 10_000 }).toEqual(['yes', 'no', 'yes'])
  await expect(count(page)).toHaveText('4 of 10')
})

test('optimistic: Send', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await answerAll(page, 'Yes')
  await page.route(ACTIONS, async (route) => {
    await wait(1000)
    await route.continue()
  })
  await button(page, 'Send my answers').click()
  await expect(button(page, 'Sending')).toBeDisabled()
  await expect(heading(page, 'Sent')).toBeVisible()
})

test('app: Every control has a name and a 48 pixel target (swiping)', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  const check = async () => {
    // Wait for a leaving card or a closing dialog, which are not controls to reach.
    await expect(page.getByTestId('leaving-card')).toHaveCount(0)
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    expect(await smallControls(page)).toEqual([])
  }
  await check()
  await button(page, 'More').click()
  await expect(dialog(page)).toContainText('A Director')
  await check()
  await button(page, 'Close').click()
  await expect(dialog(page)).toBeHidden()
  await answerAll(page, 'Yes')
  await check()
  await button(page, 'Send my answers').click()
  await expect(heading(page, 'Sent')).toBeVisible()
  await check()
})
