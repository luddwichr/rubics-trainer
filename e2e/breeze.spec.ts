import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const butterfly = (page: Page) => page.locator('.butterfly')
const animations = (page: Page) =>
  page.locator('.stage').evaluate((stage) => stage.getAnimations({ subtree: true }).length)

/** Waits until the butterfly is in the air, checks that its whole way is inside the stage, and lets it land. */
async function fly(page: Page) {
  await expect(butterfly(page)).toHaveClass(/flying/)
  const outside = await butterfly(page).evaluate((node) => {
    const stage = node.closest('.stage')!.getBoundingClientRect()
    const flight = node.parentElement!.getAnimations()[0]!
    const places = Array.from({ length: 40 }, (_, i) => {
      flight.currentTime = (Number(flight.effect!.getTiming().duration) * i) / 40
      return node.getBoundingClientRect()
    })
    flight.finish()
    return places.filter(
      (box) =>
        box.left < stage.left - 1 ||
        box.top < stage.top - 1 ||
        box.right > stage.right + 1 ||
        box.bottom > stage.bottom + 1,
    ).length
  })
  expect(outside).toBe(0)
  await expect(butterfly(page)).not.toHaveClass(/flying/)
  return (await butterfly(page).boundingBox())!
}

test('the butterfly flies from one place to the next, inside the stage', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  const first = await fly(page)
  const second = await fly(page)
  expect(Math.hypot(second.x - first.x, second.y - first.y)).toBeGreaterThan(30)
})

test('the butterfly stays inside the stage after the device is turned', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  await fly(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await fly(page)
})

test('the tree sways in the breeze', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  await expect(page.locator('.tree')).toHaveCSS('animation-name', 'breeze')
})

test('tree and butterfly stand still when the device asks for less movement', async ({ page }) => {
  await page.goto('./') // the fixtures ask for less movement
  await expect(butterfly(page)).toBeVisible()
  await expect.poll(() => animations(page)).toBe(0)
  await expect(butterfly(page)).not.toHaveClass(/flying/)
})

test('tree and butterfly start to move when the setting changes while the app is open', async ({ page }) => {
  await page.goto('./')
  await expect.poll(() => animations(page)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(() => animations(page)).toBeGreaterThan(0)
})
