// The loading screen between finishing picks and the first card. It is put up once and only moves
// forward: no other screen flashes up first, and its words never go back.
import { expect, test, type Page } from '@playwright/test'
import {
  answerAll,
  button,
  card,
  choose,
  COMEDY,
  count,
  heading,
  picking,
  send,
  serverView,
  swiping,
  THRILLER,
  type Night,
} from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const POSTERS = /\/t\/p\/w(500|780)\//
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Keeps every heading the phone shows from now on, and counts the screens that held them. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const seen = { headings: [] as string[], screens: new Set<Element>() }
    Object.assign(window, { seen })
    const look = () => {
      const now = document.querySelector('h1')?.textContent ?? ''
      if (now !== seen.headings.at(-1)) seen.headings.push(now)
      // The swipe screen's heading is for screen readers, and is not a loading screen.
      const screen = document.querySelector('main')
      if (screen && now.startsWith('Still getting')) seen.screens.add(screen)
      if (screen && now === 'Getting movies') seen.screens.add(screen)
    }
    look()
    new MutationObserver(look).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })
}

const seen = (page: Page) =>
  page.evaluate(() => {
    const { seen } = window as unknown as {
      seen: { headings: string[]; screens: Set<Element> }
    }
    return { headings: seen.headings, loadingScreens: seen.screens.size }
  })

test('movie-service: Still getting movies stays until the first card', async ({ browser }) => {
  night = await picking(browser, { env: { DELAY_NOTICE_MS: '300' } })
  const { alex, sam, tmdb } = night
  // The movies take longer than the notice, and so then do the posters.
  tmdb.addFault({ path: '/3/', delayMs: 800, times: 1 })
  await alex.page.route(POSTERS, async (route) => {
    await wait(1000)
    await route.continue()
  })
  await choose(sam.page, THRILLER)
  await watch(alex.page)
  await choose(alex.page, COMEDY)
  await expect(card(alex.page)).toBeVisible()
  const { headings, loadingScreens } = await seen(alex.page)
  expect(headings.filter((h) => h.includes('etting'))).toEqual([
    'Getting movies',
    'Still getting movies',
  ])
  expect(loadingScreens).toBe(1)
})

test('picking: The last to finish goes straight to loading', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await choose(sam.page, THRILLER)
  await expect
    .poll(async () => (await serverView(alex.page)).session?.partner?.picksDone)
    .toBe(true)
  await button(alex.page, COMEDY).click()
  // A slow line, so that whatever is shown before the server answers can be seen.
  await alex.page.route('**/api/sessions/*/actions', async (route) => {
    await wait(500)
    await route.continue()
  })
  await watch(alex.page)
  await button(alex.page, 'Done').click()
  await expect(card(alex.page)).toBeVisible()
  expect((await seen(alex.page)).headings).toEqual([
    'What are you in the mood for?',
    'Getting movies',
    'Choose movies',
  ])
})

test('results: The last to be ready goes straight to loading, not the old batch', async ({
  browser,
}) => {
  night = await swiping(browser)
  const { alex, sam } = night
  for (const phone of [alex, sam]) {
    await answerAll(phone.page, 'No')
    await send(phone.page)
  }
  await button(sam.page, 'Next batch').click()
  await expect
    .poll(async () => (await serverView(alex.page)).session?.partner?.nextReady)
    .toBe(true)
  await expect(alex.page.getByText('Sam is ready for the next batch.')).toBeVisible()
  await alex.page.route('**/api/sessions/*/actions', async (route) => {
    await wait(500)
    await route.continue()
  })
  await watch(alex.page)
  await button(alex.page, 'Next batch').click()
  await expect(count(alex.page)).toHaveText('1 of 10')
  expect((await seen(alex.page)).headings).toEqual([
    'No match yet',
    'Getting movies',
    'Choose movies',
  ])
})

test('swiping: Undo from the send screen goes straight back to the card', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await answerAll(page, 'Yes')
  await expect(heading(page, 'That’s all 10')).toBeVisible()
  await watch(page)
  await button(page, 'Undo').click()
  await expect(count(page)).toHaveText('10 of 10')
  expect((await seen(page)).headings).not.toContain('Getting movies')
})

const popcorn = (page: Page) => page.getByTestId('popcorn')

/** What the animation is animating: how many are running, and which properties they change. */
const animating = (page: Page) =>
  popcorn(page).evaluate((art) => {
    const running = art.getAnimations({ subtree: true }).filter((a) => a.playState === 'running')
    const changed = running.flatMap((a) =>
      (a.effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame)),
    )
    const timing = ['offset', 'computedOffset', 'easing', 'composite']
    return {
      running: running.length,
      changes: [...new Set(changed.filter((name) => !timing.includes(name)))].sort(),
    }
  })

test('app: Waiting for movies', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam, tmdb } = night
  tmdb.addFault({ path: '/3/', delayMs: 1500, times: 1 })
  await choose(sam.page, THRILLER)
  await choose(alex.page, COMEDY)
  await expect(heading(alex.page, 'Getting movies')).toBeVisible()
  await expect(popcorn(alex.page)).toBeVisible()
  const { running, changes } = await animating(alex.page)
  expect(running).toBeGreaterThan(0)
  // Only what the phone can animate while its main thread is busy.
  expect(changes).toEqual(['opacity', 'transform'].filter((name) => changes.includes(name)))
  expect(changes).toContain('transform')
})

test('app: Waiting for posters', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam, tmdb } = night
  tmdb.addFault({ path: '/3/', delayMs: 800, times: 1 })
  await alex.page.route(POSTERS, async (route) => {
    await wait(1500)
    await route.continue()
  })
  await choose(sam.page, THRILLER)
  await choose(alex.page, COMEDY)
  const first = await popcorn(alex.page).elementHandle()
  await expect.poll(async () => (await serverView(alex.page)).session?.phase).toBe('swiping')
  // The same picture as before the movies arrived, so it has not started again.
  await expect(popcorn(alex.page)).toBeVisible()
  expect(await first?.evaluate((art) => art.isConnected)).toBe(true)
  await expect(card(alex.page)).toBeVisible()
  await expect(popcorn(alex.page)).toHaveCount(0)
})

test('app: Waiting with reduced motion', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam, tmdb } = night
  await alex.page.emulateMedia({ reducedMotion: 'reduce' })
  tmdb.addFault({ path: '/3/', delayMs: 1500, times: 1 })
  await choose(sam.page, THRILLER)
  await choose(alex.page, COMEDY)
  await expect(popcorn(alex.page)).toBeVisible()
  expect(await animating(alex.page)).toEqual({ running: 1, changes: ['opacity'] })
})
