import { readdir } from 'node:fs/promises'
import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { RIGHT, countPlayed, expect, listRecordings, swipe, test } from './fixtures'

const tap = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

/** Every view, and what leads to its other screens */
const VIEWS: { view: string; screen?: string; prepare?: (page: Page) => Promise<void> }[] = [
  { view: '' },
  { view: '#/lernen' },
  { view: '#/lernen/0' },
  { view: '#/lernen/4' },
  { view: '#/lernen/4', screen: 'with moves', prepare: (page) => tap(page, 'Weiter') },
  {
    view: '#/lernen/4',
    screen: 'with the longest trick',
    prepare: async (page) => {
      for (let i = 0; i < 4; i++) {
        await tap(page, 'Weiter')
      }
      await expect(page.getByRole('heading', { name: 'Umsteigen nach rechts' })).toBeVisible()
    },
  },
  { view: '#/lernen/9' },
  { view: '#/lernen/3/ueben' },
  { view: '#/lernen/3/ueben', screen: 'with a tip', prepare: (page) => tap(page, 'Tipp') },
  {
    view: '#/spielen',
    screen: 'with a mixed cube',
    prepare: async (page) => {
      await page.keyboard.press('r')
      await expect(page.getByRole('button', { name: 'Merkzettel' })).toBeVisible()
    },
  },
  {
    view: '#/spielen',
    screen: 'with the card of a station',
    prepare: async (page) => {
      await page.keyboard.press('r')
      await tap(page, 'Merkzettel')
      await expect(page.locator('.trick-card')).toBeVisible()
    },
  },
  { view: '#/mein-wuerfel' },
  {
    view: '#/mein-wuerfel',
    screen: 'painting with a problem',
    prepare: async (page) => {
      await tap(page, 'Selbst anmalen')
      await tap(page, 'Fertig')
    },
  },
  { view: '#/merkzettel' },
  {
    view: '#/merkzettel',
    screen: 'while trying a trick',
    prepare: (page) => tap(page, 'Ausprobieren: Zwei Fahrstühle, Umsteigen nach rechts'),
  },
  { view: '#/einstellungen' },
  { view: '#/ueber' },
]

for (const { view, screen, prepare } of VIEWS) {
  const name = `view "${view}"${screen ? ` ${screen}` : ''}`
  const openOnSmallPhone = async (page: Page) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(`./${view}`)
    await expect(page.locator('.panel > *').first()).toBeVisible()
    await prepare?.(page)
  }

  test(`${name} fits small phones`, async ({ page }) => {
    await openOnSmallPhone(page)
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

  test(`${name} passes the accessibility check on small phones`, async ({ page }) => {
    await openOnSmallPhone(page)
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
  await expect(page.getByRole('button', { name: 'Merkzettel' })).toBeVisible()
  const buttonTop = () => button.evaluate((node) => node.getBoundingClientRect().top)
  const before = await tops()
  const restingTop = await buttonTop()
  await button.hover()
  await page.mouse.down()
  await expect.poll(buttonTop).toBeCloseTo(restingTop + 3)
  expect(await tops()).toEqual(before)
})

// The width of the page and the height between its margins of 10 mm, in CSS pixels
for (const { format, width, height } of [
  { format: 'A4', width: 794, height: 1046 },
  { format: 'Letter', width: 816, height: 980 },
]) {
  test(`prints the sheet on two ${format} pages without the header of the browser, and splits no station`, async ({
    page,
  }) => {
    await page.goto('./#/merkzettel')
    await expect(page.locator('.sheet')).toBeVisible()
    // What the user tries right now does not belong on the paper.
    await tap(page, 'Ausprobieren: Zwei Fahrstühle, Umsteigen nach rechts')
    await page.evaluate(() => document.fonts.ready)
    // Browsers print their header into their own margins.
    // The sheet only fits on two pages when it replaces these wide ones.
    const margin = '25mm'
    const pdf = await page.pdf({ format, margin: { top: margin, right: margin, bottom: margin, left: margin } })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2)

    // A station that avoids breaks is only split when it is higher than a page.
    await page.emulateMedia({ media: 'print' })
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('img', { name: 'Der Zauberwürfel' })).toBeHidden()
    await expect(page.locator('.strip')).toHaveCount(9)
    await expect(page.locator('.strip').filter({ visible: true })).toHaveCount(8)
    for (const station of await page.locator('.sheet > li').all()) {
      await expect(station).toHaveCSS('break-inside', 'avoid')
      expect((await station.boundingBox())!.height).toBeLessThan(height)
    }
  })
}

test('the sheet helps with the stations where no piece may fit', async ({ page }) => {
  await page.goto('./#/merkzettel')
  const helped = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Klappt es nicht?' }) })
  await expect(helped.getByRole('heading', { level: 2 })).toHaveText([
    '3. Der Fahrstuhl',
    '4. Zwei Fahrstühle',
    '6. Das Karussell',
    '7. Bäumchen, wechsle dich',
  ])
  await expect(helped.first()).toContainText('Oben ist keine weiße Ecke?')
})

test('the sheet names its stations on a phone held sideways', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./#/merkzettel')
  await expect(page.getByRole('heading', { name: '1. Die Blume' })).toBeVisible()
})

test('shows on the sheet how to hold the cube for each station', async ({ page }) => {
  await page.goto('./#/merkzettel')
  const stations = page.locator('.sheet > li')
  await expect(stations).toHaveCount(8)
  for (const station of await stations.all()) {
    await expect(station.locator('.cube-picture')).toBeVisible()
  }
  await expect(stations.filter({ hasText: 'Das gelbe Kreuz' }).getByRole('figure')).toHaveText([
    'Punkt',
    'Haken',
    'Strich',
  ])
})

for (const width of [320, 390]) {
  test(`at ${width} px the sheet shows a trick of two lifts in two rows, one for each lift`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('./#/merkzettel')
    const station = page.locator('.sheet > li').filter({ hasText: '4. Zwei Fahrstühle' })
    const pictures = station.getByRole('list').first().getByRole('img')
    await expect(pictures).toHaveCount(10)
    const boxes = await pictures.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { left, right, top } = node.getBoundingClientRect()
        return { left, right, top: Math.round(top) }
      }),
    )
    for (const row of [boxes.slice(0, 5), boxes.slice(5)]) {
      expect(new Set(row.map(({ top }) => top)).size).toBe(1)
      const gaps = row.slice(1).map(({ left }, i) => left - row[i]!.right)
      expect(gaps[0]!).toBeGreaterThan(Math.max(...gaps.slice(1)) + 5)
    }
    expect(boxes[5]!.top).toBeGreaterThan(boxes[4]!.top)
  })
}

test('the sheet lets the user try every trick and every help', async ({ page }) => {
  await page.goto('./#/merkzettel')
  await expect(page.getByRole('button', { name: 'Ausprobieren' })).toHaveCount(14)
  await expect(page.getByRole('button', { name: 'Klappt es nicht?' })).toHaveCount(4)
})

test('a trick on the sheet can be tried move by move, again, and closed', async ({ page }) => {
  await page.goto('./#/merkzettel')
  const start = page.getByRole('button', { name: 'Ausprobieren: Der Fahrstuhl', exact: true })
  await start.click()
  for (const words of ['rechts hoch', 'oben nach links', 'rechts runter', 'oben nach rechts']) {
    await expect(page.locator('.move-words')).toHaveText(words)
    await tap(page, 'Dreh!')
  }
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
  // A quick tap too many still counts for "Dreh!", so the button only works after a moment.
  await expect(async () => {
    await page.getByRole('button', { name: 'Noch einmal' }).click({ timeout: 500 })
    await expect(page.locator('.move-words')).toHaveText('rechts hoch', { timeout: 100 })
  }).toPass()
  await tap(page, 'Schließen')
  await expect(page.locator('.move-words')).toHaveCount(0)
  await expect(start).toBeFocused()
})

test('one quick tap too many does not start the trick on the sheet again', async ({ page }) => {
  await page.goto('./#/merkzettel')
  await tap(page, 'Ausprobieren: Die Blume')
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        new MutationObserver((_, observer) => {
          const again = [...document.querySelectorAll('button')].find((node) => node.textContent === 'Noch einmal')
          if (again) {
            observer.disconnect()
            again.click()
            resolve()
          }
        }).observe(document.body, { childList: true, subtree: true })
        const turn = [...document.querySelectorAll('button')].find((node) => node.textContent === 'Dreh!')
        turn!.click()
      }),
  )
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
})

test('trying another trick on the sheet ends the one before', async ({ page }) => {
  await page.goto('./#/merkzettel')
  await tap(page, 'Ausprobieren: Die Blume')
  await tap(page, 'Ausprobieren: Das weiße Kreuz')
  await expect(page.locator('.move-words')).toHaveText('oben nach links')
  await expect(page.getByRole('button', { name: 'Ausprobieren: Die Blume' })).toBeVisible()
})

test('a swipe on the cube makes the move that the sheet asks for', async ({ page }) => {
  await page.goto('./#/merkzettel')
  await tap(page, 'Ausprobieren: Die Blume')
  await expect(page.locator('.move-words')).toHaveText('rechts hoch')
  await swipe(page, RIGHT.low, RIGHT.high)
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
})

test('on a phone the cube only covers the sheet while the user tries something', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await page.goto('./#/merkzettel')
  const cube = page.getByRole('img', { name: 'Der Zauberwürfel' })
  await expect(page.getByRole('heading', { name: '1. Die Blume' })).toBeVisible()
  await expect(cube).toBeHidden()
  await tap(page, 'Ausprobieren: Das Karussell, Klappt es nicht?')
  await expect(cube).toBeInViewport()
  await expect(page.locator('.moves')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeInViewport({ ratio: 1 })
  await tap(page, 'Schließen')
  await expect(cube).toBeHidden()
  await expect(page.getByRole('button', { name: 'Ausprobieren: Das Karussell, Klappt es nicht?' })).toBeInViewport()
})

test('the longest trick on the sheet shows its next move on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./#/merkzettel')
  await tap(page, 'Ausprobieren: Das Karussell')
  await expect(page.locator('.strip .now')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Dreh!' })).toBeInViewport({ ratio: 1 })
})

test('names itself also where the cube cannot be drawn', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
})

test('reads aloud what the mouse says, also in two parts', async ({ page }) => {
  await page.goto('./#/lernen/3/ueben')
  const played = await countPlayed(page)
  await page.getByRole('button', { name: 'Vorlesen' }).click()
  await expect.poll(played).toBe(2)
})

test('reads a new text by itself, but not again when the page is only drawn anew', async ({ page }) => {
  await page.goto('./#/lernen/1')
  const recordings = listRecordings(page)
  const played = await countPlayed(page)
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect.poll(played).toBe(1)
  await page.getByRole('button', { name: 'Dreh!' }).click()
  await expect(page.locator('.move-words')).toHaveText('Geschafft!')
  await page.getByRole('button', { name: 'Weiter' }).click()
  await expect.poll(played).toBe(2)
  expect(recordings, 'no recording twice').toEqual([...new Set(recordings)])
})

test('reads the first text after the first tap, because browsers allow no sound before', async ({ page }) => {
  await page.goto('./')
  const played = await countPlayed(page)
  await page.getByRole('heading', { name: 'Die Würfelmaus' }).click()
  await expect.poll(played).toBe(1)
})

test('on a phone held sideways the bar is above the cube, and the panel fills the whole height', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  for (const view of ['', '#/lernen/1']) {
    await page.goto(`./${view}`)
    await expect(page.locator('.panel > *').first()).toBeVisible()
    expect(await page.locator('.panel').boundingBox()).toEqual({ x: 422, y: 0, width: 422, height: 390 })
    expect(await page.getByRole('banner').boundingBox()).toMatchObject({ x: 0, y: 0, width: 422 })
  }
})

for (const [width, height] of [
  [700, 600],
  [1024, 768],
  [1280, 800],
  [1920, 1080],
] as const) {
  test(`at ${width}x${height} the bar is above the panel and in line with it, next to the cube`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./#/lernen/1')
    const back = (await page.getByRole('link', { name: 'Zurück' }).boundingBox())!
    const content = (await page.locator('.speech').boundingBox())!
    expect(back.x).toBeCloseTo(content.x, 0)
    expect(back.y + back.height).toBeLessThanOrEqual(content.y)
    expect(await page.locator('.stage').boundingBox()).toEqual({ x: 0, y: 0, width: width / 2, height })
  })
}

for (const [width, height] of [
  [320, 200],
  [568, 320],
] as const) {
  test(`at ${width}x${height} the back button is big enough and can be tapped`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./#/lernen/7')
    const back = page.getByRole('link', { name: 'Zurück' })
    expect((await back.boundingBox())!.width).toBeGreaterThanOrEqual(44)
    await back.click()
    await expect(page.getByRole('heading', { name: 'Lernen' })).toBeVisible()
  })
}

test('works in a browser that refuses the service worker', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.serviceWorker.register = () => Promise.reject(new Error('refused'))
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
})

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' })

  const storedIn = (page: Page, cacheName: string) =>
    page.evaluate(async (name) => {
      const cache = await caches.open(name)
      return (await cache.keys()).map(({ url }) => url.slice(document.baseURI.length)).toSorted()
    }, cacheName)

  /** The recordings follow in the background, after the app itself. */
  async function expectAllRecordingsStored(page: Page) {
    const recordings = (await readdir('dist/audio')).map((file) => `audio/${file}`)
    await expect.poll(() => storedIn(page, 'wuerfelmaus-audio')).toEqual(recordings.toSorted())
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
    expect(stored.filter(Boolean)).toEqual(expected.toSorted())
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

for (const view of ['#/lernen/3/ueben', '#/spielen']) {
  test(`the four buttons of "${view}" fit next to each other on every phone`, async ({ page }) => {
    await page.goto(`./${view}`)
    if (view === '#/spielen') {
      await page.keyboard.press('r')
    }
    await tap(page, 'Tipp')
    await expect(page.getByRole('button', { name: 'Dreh!' })).toBeVisible()
    await expect(page.locator('.toolbar .button')).toHaveCount(4)
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [320, 740],
      [360, 740],
      [374, 740],
      [375, 740],
      [389, 740],
      [390, 740],
      [412, 740],
      [500, 490],
      [568, 320],
      [667, 375],
      [740, 360],
      [799, 375],
      [800, 375],
      [843, 390],
      [800, 600],
      [900, 600],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height })
      const tooWide = await page
        .locator('.toolbar, .toolbar .button')
        .evaluateAll((nodes) => nodes.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent))
      expect(tooWide, `at ${width}x${height}`).toEqual([])
    }
  })
}

test('the start page opens the sheet, and its back button leads to the start page again', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Merkzettel' }).click()
  await expect(page.getByRole('heading', { name: 'Merkzettel' })).toBeVisible()
  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
})

for (const [width, height] of [
  [412, 780],
  [844, 390],
  [1280, 800],
] as const) {
  test(`at ${width}x${height} the bar with the title is equally high on the start page and in a view`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    const bar = page.getByRole('banner')
    await expect(bar.getByRole('heading', { name: 'Die Würfelmaus' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Zurück' })).toBeHidden()
    const onStartPage = await bar.boundingBox()
    await page.getByRole('link', { name: 'Lernen' }).click()
    await expect(bar.getByRole('heading', { name: 'Lernen' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Zurück' })).toBeVisible()
    expect(await bar.boundingBox()).toEqual(onStartPage)
  })
}

test('the title is larger on a desktop than on a phone, and still fits in one line', async ({ page }) => {
  await page.goto('./#/lernen/7') // the longest title
  const title = page.getByRole('banner').getByRole('heading')
  const lineHeight = () => title.evaluate((node) => parseFloat(getComputedStyle(node).lineHeight))
  await page.setViewportSize({ width: 412, height: 780 })
  const onPhone = await lineHeight()
  for (const width of [900, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await lineHeight()).toBeGreaterThan(onPhone * 1.3)
    expect((await title.boundingBox())!.height).toBeCloseTo(await lineHeight(), 0)
  }
})

test('the entries of the menu on the start page are in line', async ({ page }) => {
  await page.goto('./')
  const titles = page.getByRole('navigation').locator('strong')
  await expect(titles).toHaveText(['Lernen', 'Spielen', 'Mein Würfel', 'Merkzettel'])
  const lefts = await titles.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().left))
  expect(new Set(lefts).size).toBe(1)
})

test('the whole start page fits on a phone without scrolling', async ({ page }) => {
  // A Pixel 9 with the address bar of the browser
  await page.setViewportSize({ width: 412, height: 780 })
  await page.goto('./')
  await expect(page.getByRole('link', { name: 'Über die App' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  expect(await page.locator('.panel').evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0)
})

for (const view of ['#/lernen', '#/einstellungen', '#/ueber']) {
  test(`view "${view}" shows the cube on a tablet, but not on a phone`, async ({ page }) => {
    const cube = page.getByRole('img', { name: 'Der Zauberwürfel' })
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto(`./${view}`)
    await expect(cube).toBeVisible()
    await page.setViewportSize({ width: 412, height: 780 })
    await expect(page.locator('.panel > *').first()).toBeVisible()
    await expect(cube).toBeHidden()
  })
}

test('a hidden cube takes no work, and turns again once there is room for it', async ({ page }) => {
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.clear
    Object.assign(window, { pictures: 0 })
    WebGL2RenderingContext.prototype.clear = function (mask) {
      ;(window as unknown as { pictures: number }).pictures++
      original.call(this, mask)
    }
  })
  /** How many pictures of the cube the app draws during some frames */
  const drawn = () =>
    page.evaluate(async () => {
      const count = () => (window as unknown as { pictures: number }).pictures
      const before = count()
      for (let frame = 0; frame < 10; frame++) {
        await new Promise(requestAnimationFrame)
      }
      return count() - before
    })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 412, height: 780 })
  await page.goto('./#/lernen')
  await expect(page.getByRole('heading', { name: 'Lernen' })).toBeVisible()
  await expect.poll(drawn).toBe(0)
  await page.setViewportSize({ width: 768, height: 1024 })
  await expect.poll(drawn).toBeGreaterThan(5)
})

test('the cube on the start page glides back after a drag instead of jumping', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  await expect(page.locator('canvas')).toBeVisible()
  // The test decides when the next frame comes, and how much later it is.
  await page.evaluate(() => {
    let now = performance.now() * 100
    let waiting: FrameRequestCallback[] = []
    window.requestAnimationFrame = (callback) => waiting.push(callback)
    const pictureAfter = (ms: number) => {
      now += ms
      const callbacks = waiting
      waiting = []
      callbacks.forEach((callback) => callback(now))
      return document.querySelector('canvas')!.toDataURL()
    }
    Object.assign(window, { pictureAfter })
    // The last frame of the browser hands over to the frames of the test.
    return new Promise((resolve) => setTimeout(resolve, 100))
  })
  const pictureAfter = (ms: number) =>
    page.evaluate((time) => (window as unknown as { pictureAfter(ms: number): string }).pictureAfter(time), ms)

  const { x, y, width, height } = (await page.locator('canvas').boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width * 0.9, y + height / 2, { steps: 4 })
  const held = await pictureAfter(16)
  await page.mouse.up()
  expect(await pictureAfter(16)).toBe(held)
  const onTheWay = await pictureAfter(160)
  expect(onTheWay).not.toBe(held)
  expect(await pictureAfter(160)).not.toBe(onTheWay)
})

test('the keyboard focus goes to where the user goes on in the next view', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Lernen' }).press('Enter')
  await expect(page.locator('.next a')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.toolbar .main')).toBeFocused()
})

test('the keyboard focus goes to the title of a view without a main button', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Merkzettel' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Merkzettel', level: 1 })).toBeFocused()
})

test('the keyboard focus goes to the first entry when the back button leads to the start page', async ({ page }) => {
  await page.goto('./#/spielen')
  await page.getByRole('link', { name: 'Zurück' }).press('Enter')
  await expect(page.getByRole('link', { name: 'Lernen' })).toBeFocused()
})
