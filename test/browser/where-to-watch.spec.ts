// Where to watch a movie on the shared list.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { MOVIES } from '../support/movies.ts'
import {
  answerAll,
  button,
  send,
  serverView,
  smallControls,
  swiping,
  type Night,
  type NightOptions,
} from '../support/screens.ts'

let night: Night | undefined

test.afterEach(async () => {
  await night?.close()
  night = undefined
})

const dialog = (page: Page) => page.getByRole('dialog')
const section = (page: Page) => page.getByRole('region', { name: 'Where to watch in Australia' })
const services = (page: Page, kind: string) =>
  section(page).getByRole('list', { name: kind }).getByRole('listitem')
const NOWHERE = 'Not on any service in Australia right now.'
const UNAVAILABLE = 'Where to watch is unavailable right now.'

/** Both say yes to everything, so that the list is on both phones. */
async function listed(browser: Browser, options: NightOptions = {}) {
  night = await swiping(browser, options)
  for (const phone of [night.alex, night.sam]) {
    await answerAll(phone.page, 'Yes')
    await send(phone.page)
  }
  const { page } = night.alex
  await expect(page.getByRole('heading', { name: 'You matched' })).toBeVisible()
  const top = (await serverView(page)).session?.list?.entries[0]?.card
  if (!top) throw new Error('The list is empty')
  return {
    page,
    top,
    tmdb: night.tmdb,
    open: () => page.getByRole('button', { name: top.title }).click(),
  }
}

test('where-to-watch: Streaming and rental', async ({ browser }) => {
  const { page, top, open } = await listed(browser)
  await open()
  await expect(services(page, 'Stream')).toHaveText(['Fakeflix', 'Free Telly'])
  await expect(services(page, 'Rent or buy')).toHaveText(['Corner Video', 'Film Shop'])
  await expect(section(page).getByRole('link', { name: 'See all options' })).toHaveAttribute(
    'href',
    `https://www.themoviedb.org/movie/${String(top.movieId)}/watch?locale=AU`,
  )
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  expect(await smallControls(page)).toEqual([])
})

test('where-to-watch: Listed nowhere', async ({ browser }) => {
  const { page, open } = await listed(browser, { movies: MOVIES.map((m) => ({ ...m, watch: {} })) })
  await open()
  await expect(section(page)).toContainText(NOWHERE)
  await expect(section(page).getByRole('list')).toHaveCount(0)
})

test('where-to-watch: Could not be fetched', async ({ browser }) => {
  const { page, top, tmdb, open } = await listed(browser)
  tmdb.addFault({ path: `/3/movie/${String(top.movieId)}/watch`, status: 500 })
  await open()
  await expect(section(page)).toContainText(UNAVAILABLE)
  await expect(section(page)).not.toContainText(NOWHERE)
  // The rest of the details still show, and opening it again tries again.
  await expect(dialog(page)).toContainText('A Director')
  tmdb.reset()
  await button(page, 'Close').click()
  await open()
  await expect(services(page, 'Stream').first()).toHaveText('Fakeflix')
})

test('where-to-watch: Credit shown', async ({ browser }) => {
  const { page, open } = await listed(browser)
  await open()
  await expect(services(page, 'Stream').first()).toBeVisible()
  await expect(section(page)).toContainText('Data from JustWatch')
})

test('where-to-watch: Looking at a card while swiping', async ({ browser }) => {
  night = await swiping(browser)
  const { page } = night.alex
  await button(page, 'More').click()
  await expect(dialog(page)).toContainText('A Director')
  await expect(dialog(page)).not.toContainText('Where to watch')
  expect(night.tmdb.requests().filter((r) => r.path.endsWith('/watch/providers'))).toEqual([])
})
