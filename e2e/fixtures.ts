import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test as base } from '@playwright/test'
import type { Page } from '@playwright/test'
import { About } from './pages/about'
import { App } from './pages/app'
import { Cheatsheet } from './pages/cheatsheet'
import { Cube } from './pages/cube'
import { Lessons } from './pages/lessons'
import { MyCube } from './pages/my-cube'
import { Play } from './pages/play'
import { Scenery } from './pages/scenery'
import { Settings } from './pages/settings'
import { FakeCamera } from './support/fake-camera'
import { Sound } from './support/sound'
import { StoredData } from './support/stored-data'

export { expect } from '@playwright/test'

/** The folder for the coverage of each test, set by scripts/coverage.ts */
const COVERAGE = process.env['E2E_COVERAGE']

interface Options {
  /** Draws the cube with all pixels of the screen, which takes much longer. Only for pictures that people look at. */
  isSharp: boolean
  /** A message that the browser console shows in this test, followed by the address it is about */
  expectedMessage: RegExp | null
}

interface Fixtures {
  coverage: void
  cleanConsole: void
  /** What every view has: the bar, the panel and the stage */
  app: App
  cube: Cube
  lessons: Lessons
  play: Play
  myCube: MyCube
  cheatsheet: Cheatsheet
  settings: Settings
  about: About
  scenery: Scenery
  camera: FakeCamera
  sound: Sound
  stored: StoredData
}

/** Writes files like the ones of Node, which know the code that ran by its place in the source. */
async function measureCoverage(page: Page, folder: string, use: () => Promise<void>) {
  await mkdir(folder, { recursive: true })
  const start = () => page.coverage.startJSCoverage({ resetOnNavigation: false })
  const save = async () => {
    const entries = await page.coverage.stopJSCoverage()
    const result = entries.map(({ url, scriptId, functions }) => ({ url, scriptId, functions }))
    await writeFile(join(folder, `e2e-${randomUUID()}.json`), JSON.stringify({ result }))
  }
  // The browser forgets what ran before a reload.
  const reload = page.reload.bind(page)
  page.reload = async (options) => {
    await save()
    await start()
    return reload(options)
  }
  await start()
  await use()
  await save()
}

/** Fails every test in which the browser console shows a message. */
export const test = base.extend<Options & Fixtures>({
  isSharp: [false, { option: true }],
  expectedMessage: [null, { option: true }],
  coverage: [
    async ({ page }, use) => {
      if (COVERAGE) {
        await measureCoverage(page, COVERAGE, use)
      } else {
        await use()
      }
    },
    { auto: true },
  ],
  cleanConsole: [
    async ({ page, isSharp, expectedMessage }, use) => {
      const messages: string[] = []
      // The first belongs to serviceWorkers: 'block', the second to screenshots of WebGL
      const known = /Service Worker registration blocked by Playwright|GPU stall due to ReadPixels/
      page.on('console', (message) => {
        const text = `${message.text()} ${message.location().url}`
        if (!known.test(text) && !expectedMessage?.test(text)) {
          messages.push(text)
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
      if (!isSharp) {
        await page.addInitScript(() => {
          Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.1 })
        })
      }
      await use()
      base.expect(messages, 'browser console messages').toEqual([])
    },
    { auto: true },
  ],
  app: async ({ page }, use) => use(new App(page)),
  cube: async ({ page }, use) => use(new Cube(page)),
  lessons: async ({ page }, use) => use(new Lessons(page)),
  play: async ({ page }, use) => use(new Play(page)),
  myCube: async ({ page }, use) => use(new MyCube(page)),
  cheatsheet: async ({ page }, use) => use(new Cheatsheet(page)),
  settings: async ({ page }, use) => use(new Settings(page)),
  about: async ({ page }, use) => use(new About(page)),
  scenery: async ({ page }, use) => use(new Scenery(page)),
  camera: async ({ page }, use) => use(new FakeCamera(page)),
  sound: async ({ page }, use) => use(new Sound(page)),
  stored: async ({ page }, use) => use(new StoredData(page)),
})
