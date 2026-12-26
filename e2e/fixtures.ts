import type { Page } from '@playwright/test'
import { test as base, expect } from '@playwright/test'

export { expect }

/** Fails every test in which the browser console shows a message. */
export const test = base.extend<{ cleanConsole: void }>({
  cleanConsole: [
    async ({ page }, use) => {
      const messages: string[] = []
      // The first belongs to serviceWorkers: 'block', the second to screenshots of WebGL
      const known = /Service Worker registration blocked by Playwright|GPU stall due to ReadPixels/
      page.on('console', (message) => {
        if (!known.test(message.text())) {
          messages.push(message.text())
        }
      })
      page.on('pageerror', (error) => messages.push(error.message))
      await page.emulateMedia({ reducedMotion: 'reduce' })
      // Solving a cube takes about 200 turns, so the clock of the animations runs faster.
      await page.addInitScript(() => {
        const original = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (callback) => original((time) => callback(time * 100))
      })
      // Most of the time goes into drawing in software, so the cube is drawn with fewer pixels.
      // Every WebGL call still runs, and its errors still reach the console.
      await page.addInitScript(() => {
        Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.1 })
      })
      await use()
      expect(messages, 'browser console messages').toEqual([])
    },
    { auto: true },
  ],
})

/** Counts the recordings that start to play from now on. */
export async function countPlayed(page: Page) {
  await page.evaluate(() => {
    const original = AudioBufferSourceNode.prototype.start
    Object.assign(window, { played: 0 })
    AudioBufferSourceNode.prototype.start = function (...args) {
      ;(window as unknown as { played: number }).played++
      original.apply(this, args)
    }
  })
  return () => page.evaluate(() => (window as unknown as { played: number }).played)
}

/** Returns how to jump to the end of the recording that plays, once there is one. */
export async function skipReading(page: Page) {
  await page.evaluate(() => {
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      original.apply(this, args)
      Object.assign(window, { playing: this })
    }
  })
  return async () => {
    const playing = await page.waitForFunction(() => (window as unknown as { playing?: AudioBufferSourceNode }).playing)
    await playing.evaluate(
      (source) =>
        new Promise((resolve) => {
          source!.addEventListener('ended', resolve)
          source!.stop()
        }),
    )
  }
}

/** Lists the recordings that the page asks for from now on, also those that never get to play. */
export function listRecordings(page: Page) {
  const urls: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/audio/')) {
      urls.push(request.url())
    }
  })
  return urls
}

/** Two spots on the right side of the front, in cube coordinates */
export const RIGHT = { low: [1, -0.8, 1.5], high: [1, 0.8, 1.5] }

/** Next to the cube, from below it to above it */
export const BESIDE = { low: [-2.6, -2, 1.5], middle: [-2.6, 0, 1.5], high: [-2.6, 2, 1.5] }

/** The system takes over the next touch, for example for a gesture of its own. */
export const interruptNextSwipe = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    canvas.addEventListener(
      'pointerup',
      (e) => {
        e.stopImmediatePropagation()
        canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId }))
      },
      { capture: true, once: true },
    )
  })

/** Swipes from one spot of the cube to another, given in cube coordinates. */
export async function swipe(page: Page, from: number[], to: number[]) {
  const { start, end } = await page.evaluate(
    async (spots) => {
      const load = (file: string) => import(new URL(file, document.baseURI).href)
      const { project } = await load('js/renderer.js')
      const { HOME } = await load('js/cube-view.js')
      const canvas = document.querySelector('canvas')!
      const { left, top } = canvas.getBoundingClientRect()
      const onPage = (spot: number[]): { x: number; y: number } => {
        const [x, y] = project(canvas, spot, HOME)
        return { x: x + left, y: y + top }
      }
      return { start: onPage(spots.from), end: onPage(spots.to) }
    },
    { from, to },
  )
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 6 })
  await page.mouse.up()
}

/** Taps the big button until the text appears. */
export async function turnUntil(page: Page, text: RegExp) {
  // A whole cube takes longer than the usual 30 seconds on a small CI machine.
  base.slow()
  const end = page.locator('.bubble', { hasText: text })
  const turn = page.getByRole('button', { name: 'Dreh!' })
  const tip = page.getByRole('button', { name: 'Tipp', exact: true })
  for (let i = 0; i < 900 && !(await end.isVisible()); i++) {
    await end.or(turn).or(tip).first().waitFor()
    // Clicks inside the page are much faster than hundreds of real ones.
    await page.evaluate(async () => {
      for (let n = 0; n < 25; n++) {
        document.querySelector<HTMLElement>('.toolbar .main')?.click()
        // One click per frame, right after the frame: a click during it can miss the end of a turn and lose a frame.
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
      }
    })
  }
  await expect(end).toBeVisible()
}
