import type { Page } from '@playwright/test'
import type { App } from './pages/app'
import { expect, test } from './fixtures'
import { findA11yProblems } from './support/a11y'

test.describe('on a small phone, axe finds no problem and nothing is cut off at the side, also at 320 px width', () => {
  const smallest = { width: 360, height: 640 }
  test.use({ viewport: smallest })

  /** Checks the screen that is open. Soft, so that one problem does not hide the others. */
  async function checkScreen(page: Page, app: App, screen: string) {
    expect.soft(await findA11yProblems(page), `accessibility: ${screen}`).toEqual([])
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: 640 })
      expect.soft(await app.tooWide(), `too wide at ${width} px: ${screen}`).toEqual([])
    }
    await page.setViewportSize(smallest)
  }

  for (const [address, title] of [
    ['', 'Die Würfelmaus'],
    ['#/lernen', 'Lernen'],
    ['#/lernen/0', 'Das bunte Haus'],
    ['#/lernen/9', 'Die Abkürzung'],
    ['#/einstellungen', 'Einstellungen'],
  ] as const) {
    test(`"${title}"`, async ({ page, app }) => {
      await app.open(address)
      await expect(app.title).toHaveText(title)
      await expect(app.panel).not.toBeEmpty()
      await checkScreen(page, app, title)
    })
  }

  test('"Über die App"', async ({ page, app, about }) => {
    await about.removeClipboard()
    await about.openAbout()
    await expect(app.title).toHaveText('Über die App')
    await checkScreen(page, app, 'with closed entries')
    await about.openAllEntries()
    await about.copy.click()
    await expect(about.data).toBeVisible()
    await checkScreen(page, app, 'with open entries')
  })

  test('the pages of a station', async ({ page, app, lessons }) => {
    await app.open('#/lernen/4')
    await expect(lessons.pageDots(1)).toBeVisible()
    await checkScreen(page, app, 'the first page')
    await lessons.next.click()
    await expect(lessons.turn).toBeVisible()
    await checkScreen(page, app, 'a page with moves')
    const longestTrick = page.getByRole('heading', { name: 'Umsteigen nach rechts' })
    while (!(await longestTrick.isVisible())) {
      await lessons.next.click()
    }
    await checkScreen(page, app, 'the longest trick')
  })

  test('an exercise', async ({ page, app, lessons }) => {
    await app.open('#/lernen/3/ueben')
    await expect(lessons.exerciseText).toBeVisible()
    await checkScreen(page, app, 'without a tip')
    await lessons.askForTip()
    await checkScreen(page, app, 'with a tip')
  })

  test('"Spielen"', async ({ page, app, play }) => {
    await app.open('#/spielen')
    await play.turnByKey('r')
    await expect(play.cardToggle).toBeVisible()
    await checkScreen(page, app, 'with a mixed cube')
    await play.tip.click()
    await expect(play.turn).toBeVisible()
    await checkScreen(page, app, 'with a tip')
    await play.cardToggle.click()
    await expect(play.card('1. Die Blume')).toBeVisible()
    await checkScreen(page, app, 'with the card of a station')
  })

  test('"Mein Würfel"', async ({ page, app, myCube }) => {
    await myCube.openStart()
    await expect(myCube.startText).toBeVisible()
    await checkScreen(page, app, 'the start')
    await myCube.paint.click()
    await myCube.done.click()
    await expect(page.getByText('Ein paar Felder sind noch grau.')).toBeVisible()
    await checkScreen(page, app, 'painting with a problem')
  })

  test('"Merkzettel"', async ({ page, app, cheatsheet }) => {
    await cheatsheet.openSheet()
    await expect(cheatsheet.stations).toHaveCount(8)
    await checkScreen(page, app, 'the sheet')
    await cheatsheet.tryOut('Zwei Fahrstühle, Umsteigen nach rechts').click()
    await expect(cheatsheet.turn).toBeVisible()
    await checkScreen(page, app, 'while trying a trick')
  })
})

test('a tap on the upper edge of a button counts, although the button moves down', async ({ lessons }) => {
  await lessons.open('#/lernen/1')
  await lessons.next.click({ position: { x: 20, y: 1 } })
  await expect(lessons.pageDots(2)).toBeVisible()
})

test('pressing a button does not move what is around it', async ({ page, app, play }) => {
  await page.setViewportSize({ width: 1180, height: 820 }) // wide, where the panel is centered and moves the most
  await play.open('#/spielen')
  await play.turnByKey('r')
  await expect(play.cardToggle).toBeVisible()
  const tops = () => app.panel.evaluate((panel) => [...panel.children].map((node) => node.getBoundingClientRect().top))
  const buttonTop = async () => (await play.tip.boundingBox())!.y
  const before = await tops()
  const restingTop = await buttonTop()
  await play.tip.hover()
  await page.mouse.down()
  await expect.poll(buttonTop).toBeCloseTo(restingTop + 3)
  expect(await tops()).toEqual(before)
})

test('on a phone held sideways the bar is above the cube, and the panel fills the whole height', async ({
  page,
  app,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  for (const [address, title] of [
    ['', 'Die Würfelmaus'],
    ['#/lernen/1', '1. Die Blume'],
  ] as const) {
    await app.open(address)
    await expect(app.title).toHaveText(title)
    expect(await app.panel.boundingBox()).toEqual({ x: 422, y: 0, width: 422, height: 390 })
    expect(await app.bar.boundingBox()).toMatchObject({ x: 0, y: 0, width: 422 })
  }
})

test('on larger screens the bar is above the panel and in line with it, next to the cube', async ({
  page,
  app,
  cube,
  lessons,
}) => {
  await lessons.open('#/lernen/1')
  const dots = lessons.pageDots(1)
  await expect(dots).toBeVisible()
  for (const [width, height] of [
    [700, 600],
    [1024, 768],
    [1280, 800],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height })
    const name = `at ${width}x${height}`
    const back = (await app.back.boundingBox())!
    const content = (await dots.boundingBox())!
    expect.soft(back.x, name).toBeCloseTo(content.x, 0)
    expect.soft(back.y + back.height, name).toBeLessThanOrEqual(content.y)
    expect.soft(await cube.picture.boundingBox(), name).toEqual({ x: 0, y: 0, width: width / 2, height })
  }
})

test('the question about reading aloud is in line with the button below it on every screen', async ({
  page,
  settings,
}) => {
  await settings.openSettings()
  await expect(settings.remove).toBeVisible()
  for (const [width, height] of [
    [360, 640],
    [800, 1100],
    [844, 390],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height })
    const question = (await settings.reading.boundingBox())!
    const button = (await settings.remove.boundingBox())!
    const name = `at ${width}x${height}`
    expect.soft(question.x, name).toBeCloseTo(button.x, 0)
    expect.soft(question.width, name).toBeCloseTo(button.width, 0)
  }
})

test('on a small phone held sideways the back button is big enough and can be tapped', async ({ page, app }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await app.open('#/lernen/7')
  await expect(app.title).toHaveText('7. Bäumchen, wechsle dich')
  expect((await app.back.boundingBox())!.width).toBeGreaterThanOrEqual(44)
  await app.back.click()
  await expect(app.title).toHaveText('Lernen')
})

test('the four buttons for turning fit next to each other on every phone', async ({ page, app, play, lessons }) => {
  // The narrowest screens of each layout, where the buttons have the least room
  const screens = [
    [360, 640],
    [375, 740],
    [390, 740],
    [500, 490],
    [640, 360],
    [800, 375],
    [844, 390],
    [800, 600],
    [900, 600],
  ] as const

  async function checkButtons(view: string, names: string[]) {
    for (const name of names) {
      await expect(app.button(name)).toBeVisible()
    }
    await app.waitForFont()
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height })
      expect.soft(await app.tooWide(), `${view} at ${width}x${height}`).toEqual([])
    }
  }

  await lessons.open('#/lernen/3/ueben')
  await lessons.askForTip()
  await checkButtons('an exercise', ['Zug zurück', 'Dreh!', 'Erklären', 'Neu anfangen'])
  await play.open('#/spielen')
  await play.turnByKey('r')
  await play.tip.click()
  await expect(play.turn).toBeVisible()
  await checkButtons('"Spielen"', ['Zug zurück', 'Dreh!', 'Merkzettel', 'Mischen'])
})

test('the arrows next to the cube are completely in the picture on every screen', async ({ page, cube, play }) => {
  await play.open('#/spielen')
  for (const [width, height] of [
    [360, 640],
    [320, 640],
    [412, 780],
    [640, 360],
    [768, 1024],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height })
    const picture = (await cube.picture.boundingBox())!
    for (const [side, arrow] of Object.entries(cube.arrows)) {
      const { x, y, width: size, height: tall } = (await arrow.boundingBox())!
      const name = `${side} at ${width}x${height}`
      expect.soft(x, name).toBeGreaterThanOrEqual(picture.x)
      expect.soft(y, name).toBeGreaterThanOrEqual(picture.y)
      expect.soft(x + size, name).toBeLessThanOrEqual(picture.x + picture.width)
      expect.soft(y + tall, name).toBeLessThanOrEqual(picture.y + picture.height)
    }
  }
})

test('the bar with the title is equally high on the start page and in a view', async ({ page, app }) => {
  for (const [width, height] of [
    [412, 780],
    [844, 390],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height })
    await app.open('#/')
    await expect(app.title).toHaveText('Die Würfelmaus')
    await expect(app.back).toBeHidden()
    const onStartPage = await app.bar.boundingBox()
    await app.entry('Lernen').click()
    await expect(app.title).toHaveText('Lernen')
    await expect(app.back).toBeVisible()
    expect(await app.bar.boundingBox(), `at ${width}x${height}`).toEqual(onStartPage)
  }
})

test('the title is larger on a desktop than on a phone, and still fits in one line', async ({ page, app }) => {
  await app.open('#/lernen/7') // the longest title
  await expect(app.title).toHaveText('7. Bäumchen, wechsle dich')
  const lineHeight = () => app.title.evaluate((node) => parseFloat(getComputedStyle(node).lineHeight))
  await page.setViewportSize({ width: 412, height: 780 })
  const onPhone = await lineHeight()
  for (const width of [900, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await lineHeight()).toBeGreaterThan(onPhone * 1.3)
    expect((await app.title.boundingBox())!.height).toBeCloseTo(await lineHeight(), 0)
  }
})

test('the whole start page fits on a phone without scrolling, with the entries of its menu in line', async ({
  page,
  app,
}) => {
  // A Pixel 9 with the address bar of the browser
  await page.setViewportSize({ width: 412, height: 780 })
  await app.open()
  await expect(app.entry('Über die App')).toBeVisible()
  await app.waitForFont()
  expect(await app.hiddenHeight()).toBe(0)
  const boxes = await Promise.all(app.menuTitles().map((title) => title.boundingBox()))
  expect(new Set(boxes.map((box) => box?.x)).size).toBe(1)
})
