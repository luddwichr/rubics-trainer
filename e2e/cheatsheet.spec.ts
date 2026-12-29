import { SPOTS } from './pages/cube'
import { expect, test } from './fixtures'

test('the sheet names every station, shows how to hold the cube, and has examples and help, also on a phone held sideways', async ({
  page,
  cheatsheet,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await cheatsheet.openSheet()
  await expect(cheatsheet.station('1. Die Blume')).toBeVisible()
  await expect(cheatsheet.stations).toHaveCount(8)
  for (const station of await cheatsheet.stations.all()) {
    await expect(station.getByTestId('cube-picture')).toBeVisible()
  }
  await expect(cheatsheet.station('5. Das gelbe Kreuz').getByRole('figure')).toHaveText(['Punkt', 'Haken', 'Strich'])

  const helped = cheatsheet.stations.filter({ has: page.getByRole('heading', { name: 'Klappt es nicht?' }) })
  await expect(helped.getByRole('heading', { level: 2 })).toHaveText([
    '3. Der Fahrstuhl',
    '4. Zwei Fahrstühle',
    '6. Das Karussell',
    '7. Bäumchen, wechsle dich',
  ])
  await expect(helped.first()).toContainText('Oben ist keine weiße Ecke?')

  await expect(cheatsheet.examples).toHaveCount(14)
  await expect(cheatsheet.helps).toHaveCount(4)
})

test('on narrow phones a trick of two lifts fills two rows, one for each lift', async ({ page, cheatsheet }) => {
  await cheatsheet.openSheet()
  const pictures = cheatsheet.station('4. Zwei Fahrstühle').getByRole('list').first().getByRole('img')
  await expect(pictures).toHaveCount(10)
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 740 })
    const boxes = await pictures.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { left, right, top } = node.getBoundingClientRect()
        return { left, right, top: Math.round(top) }
      }),
    )
    for (const row of [boxes.slice(0, 5), boxes.slice(5)]) {
      expect(new Set(row.map(({ top }) => top)).size, `one line at ${width} px`).toBe(1)
      const gaps = row.slice(1).map(({ left }, i) => left - row[i]!.right)
      expect(gaps[0]!, `the turn before the lift stands apart at ${width} px`).toBeGreaterThan(
        Math.max(...gaps.slice(1)) + 5,
      )
    }
    expect(boxes[5]!.top).toBeGreaterThan(boxes[4]!.top)
  }
})

test('the user can try one trick at a time on the cube, with the button or with swipes', async ({
  cube,
  cheatsheet,
}) => {
  await cheatsheet.openSheet()
  await test.step('move by move, again, and close', async () => {
    const start = cheatsheet.tryOut('Der Fahrstuhl')
    await start.click()
    const looks: string[][] = []
    for (const words of ['rechts hoch', 'oben nach links', 'rechts runter', 'oben nach rechts']) {
      await expect(cheatsheet.words).toHaveText(words)
      looks.push(await cheatsheet.pictureLooks())
      await cheatsheet.turn.click()
    }
    await expect(cheatsheet.words).toHaveText('Geschafft!')

    // The pictures show which moves are done, which one is next, and which ones come later.
    const [next, later, done] = [looks[0]![0], looks[0]![1], looks[1]![0]]
    expect(new Set([next, later, done]).size, 'three different looks').toBe(3)
    expect(looks).toEqual([
      [next, later, later, later],
      [done, next, later, later],
      [done, done, next, later],
      [done, done, done, next],
    ])
    // A quick tap too many still counts for "Dreh!", so the button only works after a moment.
    await expect(async () => {
      await cheatsheet.again.click({ timeout: 500 })
      await expect(cheatsheet.words).toHaveText('rechts hoch', { timeout: 100 })
    }).toPass()
    await cheatsheet.close.click()
    await expect(cheatsheet.words).toHaveCount(0)
    await expect(start).toBeFocused()
  })

  await test.step('trying another trick ends the one before', async () => {
    await cheatsheet.tryOut('Die Blume').click()
    await expect(cheatsheet.words).toHaveText('rechts hoch')
    await cheatsheet.tryOut('Das weiße Kreuz').click()
    await expect(cheatsheet.words).toHaveText('oben nach links')
    await expect(cheatsheet.tryOut('Die Blume')).toBeVisible()
  })

  await test.step('a swipe makes the move', async () => {
    await cheatsheet.tryOut('Die Blume').click()
    await expect(cheatsheet.words).toHaveText('rechts hoch')
    const { low, high } = SPOTS.front.rightColumn
    await cube.swipe(low, high)
    await expect(cheatsheet.words).toHaveText('Geschafft!')
  })
})

test('the keyboard focus goes from "Dreh!" to "Noch einmal" after the last turn', async ({ cheatsheet }) => {
  await cheatsheet.openSheet()
  await cheatsheet.examples.first().press('Enter')
  await cheatsheet.turnUntil('Geschafft!')
  await expect(cheatsheet.again).toBeFocused()
})

test('one quick tap too many does not start the trick again', async ({ cheatsheet }) => {
  await cheatsheet.openSheet()
  await cheatsheet.tryOut('Die Blume').click()
  await cheatsheet.tapTurnOnceTooMany()
  await expect(cheatsheet.words).toHaveText('Geschafft!')
})

test('on a phone the cube only covers the sheet while the user tries something, and leaves the next move in sight', async ({
  page,
  cube,
  cheatsheet,
}) => {
  await page.setViewportSize({ width: 412, height: 780 })
  await cheatsheet.openSheet()
  await expect(cheatsheet.station('1. Die Blume')).toBeVisible()
  await expect(cube.picture).toBeHidden()
  const help = cheatsheet.tryOut('Das Karussell, Klappt es nicht?')
  await help.click()
  await expect(cube.picture).toBeInViewport()
  await expect(cheatsheet.moves).toBeInViewport({ ratio: 1 })
  await expect(cheatsheet.turn).toBeInViewport({ ratio: 1 })
  await cheatsheet.close.click()
  await expect(cube.picture).toBeHidden()
  await expect(help).toBeInViewport()

  await test.step('also with the longest trick on a small phone', async () => {
    await page.setViewportSize({ width: 360, height: 640 })
    await cheatsheet.tryOut('Das Karussell').click()
    await expect(cheatsheet.pictures.first()).toBeInViewport({ ratio: 1 })
    await expect(cheatsheet.turn).toBeInViewport({ ratio: 1 })
  })
})

test('the sheet prints on two pages without the header of the browser, and splits no station', async ({
  page,
  app,
  cube,
  cheatsheet,
}) => {
  const countPrints = await cheatsheet.watchPrinting()
  await cheatsheet.openSheet()
  await expect(cheatsheet.stations).toHaveCount(8)
  await cheatsheet.button('Drucken').click()
  expect(await countPrints()).toBe(1)
  const pictures = await cheatsheet.movePictures.count()
  expect(pictures).toBeGreaterThan(0)
  // What the user tries right now does not belong on the paper.
  await cheatsheet.tryOut('Zwei Fahrstühle, Umsteigen nach rechts').click()
  await expect(cheatsheet.moves).toBeVisible()
  await app.waitForFont()

  // The width of the page and the height between its margins of 10 mm, in CSS pixels
  for (const { format, width, height } of [
    { format: 'A4', width: 794, height: 1046 },
    { format: 'Letter', width: 816, height: 980 },
  ]) {
    await test.step(format, async () => {
      // Browsers print their header into their own margins.
      // The sheet only fits on two pages when it replaces these wide ones.
      const margin = '25mm'
      const pdf = await page.pdf({ format, margin: { top: margin, right: margin, bottom: margin, left: margin } })
      expect.soft(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(2)

      // A station that avoids breaks is only split when it is higher than a page.
      await page.emulateMedia({ media: 'print' })
      await page.setViewportSize({ width, height })
      await expect(page.getByRole('button')).toHaveCount(0)
      await expect(cube.picture).toBeHidden()
      await expect(cheatsheet.moves).toBeHidden()
      await expect(cheatsheet.movePictures, 'the pictures of all tricks').toHaveCount(pictures)
      for (const station of await cheatsheet.stations.all()) {
        await expect.soft(station).toHaveCSS('break-inside', 'avoid')
        expect.soft((await station.boundingBox())!.height).toBeLessThan(height)
      }
      await page.emulateMedia({ media: null })
    })
  }
})
