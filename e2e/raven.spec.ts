import type { Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { RAVEN_TEXTS } from '../dist/js/texts.js'
import { countPlayed, expect, test } from './fixtures'

const SENTENCES: string[] = RAVEN_TEXTS

const raven = (page: Page) => page.getByRole('button', { name: 'Rabe' })
const bubble = (page: Page) => page.locator('.raven-says')
const sentence = (page: Page) => page.getByText(new RegExp(`^(${SENTENCES.map(escape).join('|')})$`))
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

test('the raven says one of its sentences, aloud and in a bubble', async ({ page }) => {
  await page.goto('./')
  const played = await countPlayed(page)
  await raven(page).click()
  await expect(sentence(page)).toBeVisible()
  await expect.poll(played).toBe(1)
})

test('the bubble of the raven goes away by itself', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  await raven(page).click()
  await expect(sentence(page)).toBeVisible()
  await page.clock.fastForward(7000)
  await expect(bubble(page)).toBeEmpty()
})

test('another tap on the raven starts the time of the bubble again', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  await raven(page).click()
  await page.clock.fastForward(4000)
  await raven(page).click()
  await page.clock.fastForward(4000)
  await expect(sentence(page)).toBeVisible()
})

test('the bubble of the raven goes away when another view opens', async ({ page }) => {
  await page.goto('./')
  await raven(page).click()
  await expect(sentence(page)).toBeVisible()
  await page.getByRole('link', { name: /Spielen/ }).click()
  await expect(bubble(page)).toBeEmpty()
})

for (const [width, height] of [
  [320, 568],
  [844, 390],
] as const) {
  test(`at ${width}x${height} the raven is big enough to tap`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const view of ['./', './#/spielen']) {
      await page.goto(view)
      const size = (await raven(page).boundingBox())!
      expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44)
    }
  })

  test(`at ${width}x${height} all the raven says fits into the picture`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    let last = ''
    for (const view of ['./', './#/spielen']) {
      await page.goto(view)
      for (const wanted of SENTENCES) {
        const others = SENTENCES.filter((text) => text !== last)
        await page.evaluate((n) => (Math.random = () => n), (others.indexOf(wanted) + 0.5) / others.length)
        await raven(page).click()
        await expect(bubble(page)).toHaveText(wanted)
        last = wanted
        await expect(bubble(page).locator('p')).toBeInViewport({ ratio: 1 })
        const stage = (await page.locator('.stage').boundingBox())!
        const box = (await bubble(page).locator('p').boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(stage.x)
        expect(box.y).toBeGreaterThanOrEqual(stage.y)
        expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width)
        expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height)
      }
    }
  })
}

test('the keyboard reaches the raven after the menu of the start page', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Über die App' }).focus()
  await page.keyboard.press('Tab')
  await expect(raven(page)).toBeFocused()
})
