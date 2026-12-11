import { card, expect, section, sectionNames, test } from './fixtures'
import { row, show, type MockBackend } from './mock-backend'

/** "2027-01-06" for today plus `days`, in the local time zone (as the app computes it). */
function day(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The Rookie: season 8 watched, season 9 counted by TMDB, first episode on `airDate`. */
function addRookie(backend: MockBackend, airDate: string) {
  backend.shows.push(show(60, 'The Rookie', 9, { last_aired_season: 8, next_air_date: airDate }))
  backend.rows.push(row(60, 'done', 2, { current_season: 8 }))
}

const tabDot = (page: import('@playwright/test').Page, name: RegExp) =>
  page.getByRole('button', { name }).getByTestId('new-season-dot')

test('"Nieuw seizoen" sits above Bezig, with a dot on its tab', async ({ page, openList }) => {
  await openList()
  const headings = await page.getByRole('heading', { level: 2 }).allTextContents()
  expect(headings[0]).toMatch(/^Nieuw seizoen/)
  expect(headings[1]).toMatch(/^Bezig/)
  await expect.poll(() => sectionNames(page, 'Nieuw seizoen')).toEqual(['Done New Season'])
  await expect(card(page, 'Done New Season').getByText('Gezien t/m seizoen 1')).toBeVisible()

  await expect(tabDot(page, /^Samen/)).toBeVisible()
  await expect(tabDot(page, /^Ik/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Samen.*heeft een nieuw seizoen/ })).toBeVisible()

  // The other tab has nothing new: no section.
  await page.getByRole('button', { name: /^Ik/ }).click()
  await expect(section(page, 'Nieuw seizoen')).toHaveCount(0)
})

test('"Begin aan seizoen 2" starts the season at the bottom of Bezig', async ({ page, backend, openList }) => {
  await openList()
  await page.getByRole('button', { name: 'Begin aan seizoen 2' }).click()

  await expect.poll(() => sectionNames(page, 'Bezig')).toEqual(['Watching One', 'Watching Two', 'Done New Season'])
  expect(backend.writes.at(-1)).toMatchObject({
    method: 'PATCH',
    id: 21,
    body: { status: 'watching', current_season: 2, position: 2 },
  })
  await expect(section(page, 'Nieuw seizoen')).toHaveCount(0)
  await expect(tabDot(page, /^Samen/)).toHaveCount(0)
  await expect(card(page, 'Done New Season').getByText('Seizoen 2 van 3')).toBeVisible()
})

test('tapping a new-season card opens the show', async ({ page, openList }) => {
  await openList()
  await card(page, 'Done New Season').getByRole('link').click()
  await expect(page).toHaveURL(/#\/show\/21$/)
  await expect(page.getByRole('heading', { name: 'Done New Season', level: 1 })).toBeVisible()
  await expect(page.getByText('Nieuw seizoen', { exact: true })).toBeVisible()
})

test('an announced season that has not aired stays in Uitgekeken with its start date', async ({
  page,
  backend,
  openList,
}) => {
  addRookie(backend, day(26))
  await openList()
  await expect.poll(() => sectionNames(page, 'Uitgekeken')).toEqual(['Done Old', 'The Rookie'])
  await expect(card(page, 'The Rookie').getByText(/^Seizoen 9 vanaf \d+ \w+/)).toBeVisible()
  await expect(card(page, 'The Rookie').getByText('Gezien t/m seizoen 8')).toBeVisible()
  await expect.poll(() => sectionNames(page, 'Nieuw seizoen')).toEqual(['Done New Season'])
  expect(backend.tmdbFetches).toEqual([])
})

test('on the day the season starts the show is refreshed and moves to "Nieuw seizoen"', async ({
  page,
  backend,
  openList,
}) => {
  addRookie(backend, day(0))
  backend.tmdb.push({
    id: 60, name: 'The Rookie', original_name: 'The Rookie', first_air_date: '2018-10-16', poster_path: null,
    overview: 'A late starter.', number_of_seasons: 9, status: 'Returning Series',
    next_episode_to_air: { air_date: day(7) }, last_episode_to_air: { season_number: 9 },
  })
  await openList()
  await expect.poll(() => sectionNames(page, 'Nieuw seizoen')).toEqual(['Done New Season', 'The Rookie'])
  expect(backend.tmdbFetches).toEqual([60])
  expect(backend.shows.find((s) => s.tmdb_id === 60)?.last_aired_season).toBe(9)
  await expect(page.getByRole('button', { name: 'Begin aan seizoen 9' })).toBeVisible()
})

test('marking a show as finished keeps its season', async ({ page, backend, openList }) => {
  backend.backlogFor(11)!.current_season = 3
  await openList()
  await card(page, 'Watching Two').click()
  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Uitgekeken' }).click()
  await expect(page.getByText('Opgeslagen')).toBeVisible()
  expect(backend.writes.at(-1)?.body).toMatchObject({ status: 'done', current_season: 3 })
})
