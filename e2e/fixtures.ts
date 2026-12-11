import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { MockBackend } from './mock-backend'

type Fixtures = {
  /** The mocked Supabase. Change its data before calling `openList`. */
  backend: MockBackend
  /** Opens the list, signed in, and waits for it to load. */
  openList: () => Promise<void>
}

export const test = base.extend<Fixtures>({
  backend: async ({ context }, provide) => {
    const backend = new MockBackend()
    await backend.attach(context)
    await provide(backend)
  },
  openList: async ({ page, backend: _backend }, provide) => {
    await provide(async () => {
      await page.goto('./')
      await expect(page.getByRole('heading', { name: 'Serie Watcher' })).toBeVisible()
    })
  },
})

export { expect }

/** The show names in one section, top to bottom. */
export function sectionNames(page: Page, heading: string): Promise<string[]> {
  return section(page, heading).locator('li p.font-extrabold').allTextContents()
}

export function section(page: Page, heading: string): Locator {
  return page.locator('section', { has: page.getByRole('heading', { name: heading }) })
}

export function card(page: Page, name: string): Locator {
  return page.locator('li', { has: page.getByText(name, { exact: true }) })
}

export async function center(locator: Locator): Promise<{ x: number; y: number }> {
  await locator.scrollIntoViewIfNeeded()
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Holds the mouse on `from` long enough to pick it up, then drops it on `to`. */
export async function mouseDrag(page: Page, from: Locator, to: Locator, { offset = 10 } = {}) {
  // Put both near the top of the screen first (clear of the edges, where the
  // list would auto-scroll during the drag), then measure.
  const top = async (l: Locator) => (await l.boundingBox())!.y
  const first = (await top(from)) < (await top(to)) ? from : to
  await first.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 150))
  const box = async (l: Locator) => {
    const r = (await l.boundingBox())!
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const a = await box(from)
  const b = await box(to)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.waitForTimeout(450)
  await page.mouse.move(a.x, a.y + 5, { steps: 2 })
  await page.mouse.move(b.x, b.y + offset, { steps: 15 })
  await page.mouse.up()
  await page.waitForTimeout(300)
}
