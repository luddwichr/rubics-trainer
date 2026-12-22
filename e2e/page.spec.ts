import { readdir } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { countPlayed, expect, test } from './fixtures'

const VIEWS = [
  '',
  '#/lernen',
  '#/lernen/0',
  '#/lernen/4',
  '#/lernen/3/ueben',
  '#/spielen',
  '#/mein-wuerfel',
  '#/merkzettel',
  '#/einstellungen',
]

async function openOnSmallPhone(page: Page, view: string) {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(`./${view}`)
  await expect(page.locator('.panel > *').first()).toBeVisible()
  if (view === '#/spielen') {
    await page.keyboard.press('r') // all buttons show up once the cube is mixed
    await expect(page.getByRole('button', { name: 'Umdrehen' })).toBeVisible()
  }
}

for (const view of VIEWS) {
  test(`view "${view}" fits small phones`, async ({ page }) => {
    await openOnSmallPhone(page, view)
    const tooWide = await page.evaluate(() =>
      [...document.querySelectorAll('.panel, .panel *')]
        .filter(
          (node) =>
            node instanceof HTMLElement &&
            node.scrollWidth > node.clientWidth + 1 &&
            getComputedStyle(node).display !== 'inline',
        )
        .map((node) => node.outerHTML.slice(0, 80)),
    )
    expect(tooWide).toEqual([])
  })

  test(`view "${view}" passes the accessibility check on small phones`, async ({ page }) => {
    await openOnSmallPhone(page, view)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((n) => n.html.slice(0, 100)).join(' | ')}`)).toEqual(
      [],
    )
  })
}

test('a tap on the upper edge of a button counts, although the button moves down', async ({ page }) => {
  await page.goto('./#/lernen/1')
  await page.getByRole('button', { name: 'Weiter' }).click({ position: { x: 20, y: 1 } })
  await expect(page.getByRole('list', { name: 'Seite 2 von' })).toBeVisible()
})

test('pressing a button does not move what is around it', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 }) // wide, where the panel is centered and moves the most
  await page.goto('./#/spielen')
  const button = page.getByRole('button', { name: 'Tipp', exact: true })
  const tops = () =>
    page.locator('.panel > *').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top))
  await page.keyboard.press('r')
  await expect(page.getByRole('button', { name: 'Umdrehen' })).toBeVisible()
  const before = await tops()
  await button.hover()
  await page.mouse.down()
  await expect(button).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 3)')
  expect(await tops()).toEqual(before)
})

for (const format of ['A4', 'Letter']) {
  test(`prints the sheet with all tricks on two ${format} pages, also with wide margins`, async ({ page }) => {
    await page.goto('./#/merkzettel')
    await expect(page.locator('.sheet')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const margin = '20mm'
    const pdf = await page.pdf({ format, margin: { top: margin, right: margin, bottom: margin, left: margin } })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2)
  })
}

test('reads aloud what the mouse says, also in two parts', async ({ page }) => {
  await page.goto('./#/lernen/3/ueben')
  const played = await countPlayed(page)
  await page.getByRole('button', { name: 'Vorlesen' }).click()
  await expect.poll(played).toBe(2)
})

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' })

  const storedIn = (page: Page, cacheName: string) =>
    page.evaluate(async (name) => {
      const cache = await caches.open(name)
      return (await cache.keys()).map(({ url }) => url.slice(document.baseURI.length)).sort()
    }, cacheName)

  /** The recordings follow in the background, after the app itself. */
  async function expectAllRecordingsStored(page: Page) {
    const recordings = (await readdir('dist/audio')).map((file) => `audio/${file}`)
    await expect.poll(() => storedIn(page, 'wuerfelmaus-audio')).toEqual(recordings.sort())
  }

  test('stores every file of the app and all recordings on the first visit', async ({ page }) => {
    await page.goto('./')
    await page.evaluate(() => navigator.serviceWorker.ready)
    const files = await readdir('dist', { recursive: true, withFileTypes: true })
    const expected = files
      .filter((file) => file.isFile() && !['index.html', 'sw.js', 'OFL.txt'].includes(file.name))
      .map((file) => `${file.parentPath}/${file.name}`.replace('dist/', ''))
      .filter((file) => !file.startsWith('audio/'))
    const stored = await storedIn(page, 'wuerfelmaus-v1')
    expect(stored.filter(Boolean)).toEqual(expected.sort())
    await expectAllRecordingsStored(page)
  })

  test('works and reads aloud without a network after the first visit', async ({ page, context }) => {
    await page.goto('./')
    await page.evaluate(() => navigator.serviceWorker.ready)
    // All of them, because a download that the missing network breaks off shows up in the console
    await expectAllRecordingsStored(page)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
    const played = await countPlayed(page)
    await page.getByRole('button', { name: 'Vorlesen' }).click()
    await expect.poll(played).toBe(1)
  })
})
