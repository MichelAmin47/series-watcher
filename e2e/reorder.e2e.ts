import { devices, type CDPSession, type Page } from '@playwright/test'
import { card, center, expect, mouseDrag, sectionNames, test } from './fixtures'

const wishList = async (page: Page) => (await sectionNames(page, 'Willen we zien')).slice(0, 4)
const positions = (writes: { id?: number; body?: unknown }[]) =>
  writes.map((w) => [w.id, (w.body as { position: number }).position]).sort((a, b) => a[0]! - b[0]!)

test.describe('desktop', () => {
  test('a short click opens the show', async ({ page, openList }) => {
    await openList()
    await card(page, 'Bravo').click()
    await expect(page).toHaveURL(/#\/show\/2$/)
  })

  test('long press and drag reorders, saving only the rows that moved', async ({ page, backend, openList }) => {
    await openList()
    await mouseDrag(page, card(page, 'Alpha'), card(page, 'Charlie'))

    await expect.poll(() => wishList(page)).toEqual(['Bravo', 'Charlie', 'Alpha', 'Delta'])
    await expect(page).not.toHaveURL(/show/)
    expect(positions(backend.writes)).toEqual([[1, 2], [2, 0], [3, 1]])
    for (const w of backend.writes) expect(Object.keys(w.body as object)).toEqual(['position'])

    // It sticks after a reload (the mock kept what was saved).
    await page.reload()
    await expect.poll(() => wishList(page)).toEqual(['Bravo', 'Charlie', 'Alpha', 'Delta'])
  })

  test('a show cannot be dragged into another section', async ({ page, backend, openList }) => {
    await openList()
    await mouseDrag(page, card(page, 'Watching One'), card(page, 'Charlie'))
    await expect.poll(() => sectionNames(page, 'Bezig')).toEqual(['Watching Two', 'Watching One'])
    await expect.poll(() => wishList(page)).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
    expect(backend.backlogFor(10)?.status).toBe('watching')
  })

  test('keyboard: Space picks up, arrows move, Space drops', async ({ page, backend, openList }) => {
    await openList()
    await page.getByRole('link', { name: /Delta/ }).focus()
    await page.keyboard.press('Space')
    await page.waitForTimeout(150)
    await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(250)
    await page.keyboard.press('Space')
    await expect.poll(() => wishList(page)).toEqual(['Alpha', 'Bravo', 'Delta', 'Charlie'])
    await expect(page).not.toHaveURL(/show/)
    expect(positions(backend.writes)).toEqual([[3, 3], [4, 2]])
  })

  test('the list jumps back and says so when saving fails', async ({ page, backend, openList }) => {
    backend.failWrites = true
    await openList()
    await mouseDrag(page, card(page, 'Alpha'), card(page, 'Charlie'))
    await expect(page.getByText('De nieuwe volgorde kon niet worden opgeslagen.')).toBeVisible()
    await expect.poll(() => wishList(page)).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta'])
  })
})

test.describe('phone (touch)', () => {
  const { defaultBrowserType: _, ...iPhone } = devices['iPhone 13']
  test.use(iPhone)

  async function touchSession(page: Page): Promise<CDPSession> {
    return page.context().newCDPSession(page)
  }
  const touch = (cdp: CDPSession, type: string, points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: points })

  test('a quick swipe scrolls the list and does not reorder', async ({ page, backend, openList }) => {
    await openList()
    const cdp = await touchSession(page)
    const start = await center(card(page, 'Charlie'))
    const before = await page.evaluate(() => window.scrollY)
    await touch(cdp, 'touchStart', [start])
    for (let i = 1; i <= 10; i++) {
      await touch(cdp, 'touchMove', [{ x: start.x, y: start.y - i * 25 }])
      await page.waitForTimeout(16)
    }
    await touch(cdp, 'touchEnd', [])
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 100)
    expect(backend.writes).toEqual([])
    await expect(page).not.toHaveURL(/show/)
  })

  test('a tap opens the show', async ({ page, openList }) => {
    await openList()
    await card(page, 'Bravo').tap()
    await expect(page).toHaveURL(/#\/show\/2$/)
  })

  test('long press, drag and release reorders and vibrates once', async ({ page, backend, openList }) => {
    await openList()
    await page.evaluate(() => {
      const w = window as unknown as { vibrations: number }
      w.vibrations = 0
      navigator.vibrate = () => ++w.vibrations > 0
    })
    // Both cards on screen, clear of the bottom navigation.
    await page
      .getByRole('heading', { name: 'Willen we zien' })
      .evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 10))
    const from = await center(card(page, 'Delta'))
    const to = await center(card(page, 'Alpha'))

    const cdp = await touchSession(page)
    await touch(cdp, 'touchStart', [from])
    await page.waitForTimeout(450)
    for (let i = 1; i <= 15; i++) {
      await touch(cdp, 'touchMove', [{ x: from.x, y: from.y + ((to.y - 10 - from.y) * i) / 15 }])
      await page.waitForTimeout(16)
    }
    await expect(card(page, 'Delta').getByRole('link')).toHaveClass(/shadow-xl/)
    await touch(cdp, 'touchEnd', [])

    await expect.poll(() => wishList(page)).toEqual(['Delta', 'Alpha', 'Bravo', 'Charlie'])
    await expect(page).not.toHaveURL(/show/)
    expect(await page.evaluate(() => (window as unknown as { vibrations: number }).vibrations)).toBe(1)
    expect(positions(backend.writes)).toEqual([[1, 1], [2, 2], [3, 3], [4, 0]])
  })
})
