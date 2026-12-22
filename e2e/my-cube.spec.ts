import type { Locator, Page } from '@playwright/test'
// @ts-expect-error The app is plain JavaScript without types.
import { B, D, F, L, R, SOLVED, U, apply, parse } from '../dist/js/cube.js'
import { expect, swipe, test, turnUntil } from './fixtures'

const MIXED: (keyof typeof STICKER)[] = apply(SOLVED, parse("R U F' L D' B R' U' F L' D B'"))
const SIDES: number[] = [F, R, B, L, U, D] // the order in which the app asks for the sides
const STICKER = { y: '#e6cd32', w: '#e1e1dc', g: '#23965a', o: '#f07828', b: '#1e55af', r: '#b4232d' }

/**
 * Replaces the camera by one that looks at a side of the mixed cube.
 * window.showSide(n) shows the next one.
 */
async function fakeCamera(page: Page) {
  const sides = SIDES.map((face) => MIXED.slice(face * 9, face * 9 + 9).map((c) => STICKER[c]))
  await page.addInitScript((colors) => {
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 480
    const context = canvas.getContext('2d')!
    let side = 0
    const draw = () => {
      context.fillStyle = '#554a40'
      context.fillRect(0, 0, 640, 480)
      colors[side]!.forEach((color, i) => {
        context.fillStyle = color
        context.fillRect(320 - 172 + (i % 3) * 115 + 6, 240 - 172 + Math.floor(i / 3) * 115 + 6, 103, 103)
      })
    }
    setInterval(draw, 30)
    draw()
    Object.assign(window, { showSide: (n: number) => (side = n) })
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(30)
  }, sides)
}

test('reads a real cube with the camera and solves it together', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  for (let i = 0; i < 6; i++) {
    await page.evaluate((n) => (window as unknown as { showSide(n: number): void }).showSide(n), i)
    // Wait until the dots in the grid show this side
    const wanted = MIXED.slice(SIDES[i]! * 9, SIDES[i]! * 9 + 9)
    await expect
      .poll(() => page.locator('.grid i').evaluateAll((cells) => cells.map((cell) => cell.className)))
      .toEqual(wanted)
    await page.getByRole('button', { name: 'Foto' }).click()
  }
  await expect(page.getByText('Sieht dein Würfel genauso aus?')).toBeVisible()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
  // Every single sticker counts, and the page shows them only as a drawing
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('wuerfelmaus')!).mine.state)
  expect(saved).toEqual(MIXED)

  await page.reload()
  await expect(page.getByText('Dann machen wir weiter.')).toBeVisible()
  await page.getByRole('button', { name: 'Weiter' }).click()
  await turnUntil(page, /Juhu! Dein Würfel ist fertig/)
})

test('raven and butterfly are hidden behind the camera picture', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  const raven = page.getByRole('button', { name: 'Rabe' })
  const butterfly = page.locator('.butterfly')
  await expect(raven).toBeVisible()
  await expect(butterfly).toBeVisible()
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(raven).toBeHidden()
  await expect(butterfly).toBeHidden()
})

test('the raven falls silent when the camera starts', async ({ page }) => {
  await fakeCamera(page)
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Rabe' }).click()
  await expect(page.locator('.raven-says')).not.toBeEmpty()
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(page.locator('.raven-says')).toBeEmpty()
})

test('without a camera the cube can be painted', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no camera'))
  })
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  await expect(page.getByText('Ich kann durch deine Kamera nichts sehen.')).toBeVisible()
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  const red = page.getByRole('button', { name: 'Rot' })
  await red.click()
  await expect(red).toHaveText('1')
  await swipe(page, [1, 1, 1.5], [1, 1, 1.5])
  await expect(red).toHaveText('2')
})

test('explains what is wrong with a painted cube', async ({ page }) => {
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Selbst anmalen' }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.getByText('Ein paar Felder sind noch grau.')).toBeVisible()
})

test('the photos and the colors are big enough to tap on small phones', async ({ page }) => {
  await fakeCamera(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/mein-wuerfel')
  await page.getByRole('button', { name: 'Kamera' }).click()
  const expectBigEnough = async (buttons: Locator) => {
    await expect(buttons).toHaveCount(6)
    for (const button of await buttons.all()) {
      const { x, width, height } = (await button.boundingBox())!
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44)
      expect(x + width).toBeLessThanOrEqual(320)
    }
  }
  await expectBigEnough(page.getByRole('list', { name: 'Deine Fotos' }).getByRole('button'))
  await page.getByRole('button', { name: 'Anmalen' }).click()
  await expectBigEnough(page.getByRole('group', { name: 'Farben' }).getByRole('button'))
})
