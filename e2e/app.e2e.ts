import { test as base } from '@playwright/test'
import { card, expect, section, sectionNames, test } from './fixtures'
import { MockBackend } from './mock-backend'

base('signed out: shows the login screen', async ({ context, page }) => {
  await new MockBackend().attach(context, { signedIn: false })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Inloggen' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'E-mailadres' })).toBeVisible()
})

test('the list shows the sections per audience, in manual order', async ({ page, openList }) => {
  await openList()
  await expect(section(page, 'Bezig')).toBeVisible()
  await expect.poll(async () => (await sectionNames(page, 'Willen we zien')).slice(0, 4)).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
  await expect.poll(() => sectionNames(page, 'Bezig')).toEqual(['Watching One', 'Watching Two'])
  // Manual order, no longer "new season first"; the badge stays.
  await expect.poll(() => sectionNames(page, 'Uitgekeken')).toEqual(['Done Old', 'Done New Season'])
  await expect(card(page, 'Done New Season').getByText('Nieuw seizoen')).toBeVisible()
  await expect(page.getByText('Dropped Show')).toBeVisible()

  await page.getByRole('button', { name: /^Ik/ }).click()
  await expect.poll(() => sectionNames(page, 'Wil ik zien')).toEqual(['Ik Show'])
  await expect(page.getByText('Alpha')).toHaveCount(0)
})

test('the finished sections fold from their headings', async ({ page, openList }) => {
  await openList()
  const toggle = page.getByRole('button', { name: /Uitgekeken/ })
  await toggle.click()
  await expect(page.getByText('Done Old')).toHaveCount(0)
  await toggle.click()
  await expect(page.getByText('Done Old')).toBeVisible()
})

test('a show page changes status and season, and the show moves to the bottom of its new section', async ({
  page,
  backend,
  openList,
}) => {
  await openList()
  await card(page, 'Alpha').click()
  await expect(page).toHaveURL(/#\/show\/1$/)
  await expect(page.getByRole('heading', { name: 'Alpha' })).toBeVisible()

  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Bezig' }).click()
  await expect(page.getByText('Seizoen 1 van 3')).toBeVisible()
  expect(backend.writes.at(-1)).toMatchObject({
    method: 'PATCH',
    id: 1,
    body: { status: 'watching', current_season: 1, position: 2 },
  })

  await page.getByRole('button', { name: 'Seizoen hoger' }).click()
  await expect(page.getByText('Seizoen 2 van 3')).toBeVisible()
  expect(backend.writes.at(-1)?.body).toMatchObject({ current_season: 2 })
  expect(backend.writes.at(-1)?.body).not.toHaveProperty('position')

  await page.getByRole('button', { name: 'Terug' }).click()
  await expect.poll(() => sectionNames(page, 'Bezig')).toEqual(['Watching One', 'Watching Two', 'Alpha'])
})

test('moving a show to the other audience puts it at the bottom there', async ({ page, backend, openList }) => {
  await openList()
  await card(page, 'Bravo').click()
  await page.getByRole('button', { name: 'Alleen ik' }).click()
  await expect(page.getByText('Opgeslagen')).toBeVisible()
  expect(backend.writes.at(-1)?.body).toMatchObject({ audience: 'me', position: 1 })
})

test('search and add a show: it lands at the bottom of the wish list', async ({ page, backend, openList }) => {
  await openList()
  await page.getByRole('link', { name: 'Toevoegen' }).click()
  await page.getByRole('searchbox', { name: 'Zoek een serie' }).fill('echo')
  await page.getByRole('link', { name: /Echo/ }).click()
  await page.getByRole('button', { name: '+ Samen' }).click()
  await expect(page.getByText('Op de lijst gezet!')).toBeVisible()
  expect(backend.writes.at(-1)).toMatchObject({ method: 'POST', body: { tmdb_id: 500, audience: 'together', position: 14 } })

  await page.getByRole('button', { name: 'Terug' }).click()
  await expect.poll(async () => (await sectionNames(page, 'Willen we zien')).at(-1)).toBe('Echo')
})

test('removing a show takes it off the list', async ({ page, backend, openList }) => {
  await openList()
  await card(page, 'Charlie').click()
  await page.getByRole('button', { name: 'Van de lijst halen' }).click()
  await page.getByRole('button', { name: 'Van de lijst halen' }).click()
  await expect.poll(() => backend.writes.at(-1)?.method).toBe('DELETE')
  await page.getByRole('button', { name: 'Terug' }).click()
  await expect(page.getByText('Charlie')).toHaveCount(0)
})
