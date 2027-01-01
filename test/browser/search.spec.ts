// Naming movies while picking, on two phones (P6).
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { EDGE, MOVIES } from '../support/movies.ts'
import {
  button,
  card,
  count,
  picking,
  smallControls,
  title,
  type Night,
} from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const field = (page: Page) => page.getByRole('searchbox', { name: 'Search for a movie' })
const results = (page: Page) => page.getByRole('list', { name: 'Search results' })
const addedList = (page: Page) => page.getByRole('list', { name: 'Added movies' })
const rows = (page: Page) => results(page).getByRole('listitem')
const added = (page: Page) => addedList(page).getByRole('listitem')
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const SEARCH = '**/api/search?*'

const comedies = MOVIES.filter((m) => m.genre_ids[0] === 35 && m.id < EDGE.noPoster)

/** Searches for a movie by its whole title and adds it. */
async function add(page: Page, name: string, tag = 'Want to watch') {
  await field(page).fill(name)
  // One title can be the start of another, so the row is the one with exactly this title.
  const row = rows(page).filter({ has: page.getByText(name, { exact: true }) })
  await row.getByRole('button', { name: tag }).click()
}

test('movie-search: Two movies with one title', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  await field(page).fill('The Twin')
  await expect(rows(page)).toHaveCount(2)
  await expect(rows(page).filter({ hasText: '2019' })).toBeVisible()
  await expect(rows(page).filter({ hasText: '1984' })).toBeVisible()
})

test('movie-search: No results', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  await field(page).fill('zzzz')
  await expect(page.getByText('No movies found for “zzzz”.')).toBeVisible()
})

test('movie-search: Typing a title', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  const asked: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/api/search') asked.push(url.searchParams.get('q') ?? '')
  })
  await field(page).pressSequentially('The Twin', { delay: 40 })
  await expect(rows(page)).toHaveCount(2)
  expect(asked).toEqual(['The Twin'])
})

test('movie-search: A late answer', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  let late = false
  await page.route(SEARCH, async (route) => {
    if (new URL(route.request().url()).searchParams.get('q') !== 'The') return route.continue()
    await wait(1500)
    late = true
    await route.continue()
  })
  await field(page).fill('The')
  await page.waitForTimeout(400)
  await field(page).fill('The Twin')
  await expect(rows(page)).toHaveCount(2)
  await expect.poll(() => late).toBe(true)
  await page.waitForTimeout(300)
  await expect(rows(page)).toHaveCount(2)
})

test('movie-search: Search limited', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  await add(page, comedies[0]!.title)
  night.tmdb.addFault({ path: '/3/search', status: 429, retryAfter: '2', times: 1 })
  await field(page).fill('The Twin')
  await expect(page.getByText('Search is busy. It will try again shortly.')).toBeVisible()
  await expect(added(page)).toHaveCount(1)
  await expect(rows(page)).toHaveCount(2, { timeout: 10_000 })
})

test('movie-search: Changing a tag', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  await add(page, comedies[0]!.title)
  const want = added(page).getByRole('radio', { name: 'Want to watch' })
  const like = added(page).getByRole('radio', { name: 'Something like this' })
  await expect(want).toBeChecked()
  await added(page).getByText('Something like this').click()
  await expect(like).toBeChecked()
  await expect(want).not.toBeChecked()
  await page.reload()
  await expect(like).toBeChecked()
  await added(page).getByRole('button', { name: 'Remove' }).click()
  await expect(added(page)).toHaveCount(0)
  await expect(button(page, 'Done')).toBeDisabled()
})

test('movie-search: A sixth', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  for (const movie of comedies.slice(0, 5)) await add(page, movie.title)
  await expect(added(page)).toHaveCount(5)
  await add(page, comedies[5]!.title)
  await expect(
    page.getByText('You can have 5 to watch at most. Tag this one “Something like this”.'),
  ).toBeVisible()
  await expect(added(page)).toHaveCount(5)
  await add(page, comedies[5]!.title, 'Something like this')
  await expect(added(page)).toHaveCount(6)
})

test('movie-search: Little known movie', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  await add(alex.page, 'No Poster')
  await button(alex.page, 'Done').click()
  await add(sam.page, 'Hardly Seen')
  await button(sam.page, 'Done').click()
  const seen: string[] = []
  for (let n = 1; n <= 10 && seen.length < 2; n++) {
    await expect(count(alex.page)).toHaveText(`${String(n)} of 10`)
    const name = (await title(alex.page).textContent()) ?? ''
    if (name === 'No Poster') {
      await expect(card(alex.page).locator('img')).toHaveCount(0)
      seen.push(name)
    }
    if (name === 'Hardly Seen') seen.push(name)
    await button(alex.page, 'Yes').click()
  }
  expect(seen.sort()).toEqual(['Hardly Seen', 'No Poster'])
})

test('movie-search: Marked for the adder only', async ({ browser }) => {
  night = await picking(browser)
  const { alex, sam } = night
  const movie = comedies[0]!.title
  await add(alex.page, movie)
  await button(alex.page, 'Done').click()
  await add(sam.page, comedies[1]!.title, 'Something like this')
  await button(sam.page, 'Done').click()
  for (let n = 1; n <= 10; n++) {
    await expect(count(alex.page)).toHaveText(`${String(n)} of 10`)
    const name = (await title(alex.page).textContent()) ?? ''
    await expect(title(sam.page)).toHaveText(name)
    await expect(card(alex.page).getByText('You added this')).toHaveCount(name === movie ? 1 : 0)
    await expect(card(sam.page).getByText('You added this')).toHaveCount(0)
    if (name === movie) return
    await button(alex.page, 'Yes').click()
    await button(sam.page, 'Yes').click()
  }
  throw new Error('The added movie was not in the batch')
})

test('app: Every control has a name and a 48 pixel target (search)', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  await add(page, comedies[0]!.title)
  await field(page).fill('The Twin')
  await expect(rows(page)).toHaveCount(2)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  expect(await smallControls(page)).toEqual([])
})

test('movie-search: Remove an added movie', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  await add(page, comedies[0]!.title)
  await add(page, comedies[1]!.title)
  await added(page).filter({ hasText: comedies[0]!.title }).getByRole('button').click()
  await expect(added(page)).toHaveCount(1)
  await expect(page.getByText('1 picked')).toBeVisible()
})

test('movie-search: One character is not searched', async ({ browser }) => {
  night = await picking(browser)
  const { page } = night.alex
  let asked = 0
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/search') asked++
  })
  await field(page).fill('T')
  await page.waitForTimeout(600)
  expect(asked).toBe(0)
})
