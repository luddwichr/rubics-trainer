import { ALL_CENTERS, SOLVED, apply, solvedCube } from '../src/app/cube'
import type { State } from '../src/app/cube'
import { expect, test } from './fixtures'

/** Red and orange are the other way around. */
const MIRRORED = ALL_CENTERS[1]!
const MOVES = 'R U F'
const STANDARD_CUBE = apply(SOLVED, MOVES)
const MIRRORED_CUBE = apply(solvedCube(MIRRORED), MOVES)

test('"Spielen" and an exercise go on in the chosen colors, and "Mein Würfel" keeps the colors of the real cube', async ({
  cube,
  play,
  stored,
}) => {
  for (const { address, dataWith } of [
    { address: '#/spielen', dataWith: (state: State) => ({ play: { state } }) },
    {
      address: '#/lernen/8/ueben',
      dataWith: (state: State) => ({ place: { station: 8, exercise: { state } } }),
    },
  ]) {
    await test.step(address, async () => {
      await play.open(address)
      await stored.replace(dataWith(STANDARD_CUBE))
      await expect(play.tip).toBeVisible()
      const standard = await cube.screenshot()
      await stored.replace(dataWith(MIRRORED_CUBE))
      await expect(play.tip).toBeVisible()
      const mirrored = await cube.screenshot()
      expect(mirrored).not.toBe(standard)
      await stored.replace({ centers: MIRRORED, ...dataWith(STANDARD_CUBE) })
      await expect(play.tip).toBeVisible()
      expect(await cube.screenshot()).toBe(mirrored)
    })
  }

  await test.step('#/mein-wuerfel', async () => {
    await play.open('#/mein-wuerfel')
    await stored.replace({ mine: { state: MIRRORED_CUBE } })
    await expect(play.button('Neu anfangen')).toBeVisible()
    const mirrored = await cube.screenshot()
    await stored.replace({ centers: MIRRORED, mine: { state: MIRRORED_CUBE } })
    await expect(play.button('Neu anfangen')).toBeVisible()
    expect(await cube.screenshot()).toBe(mirrored)
  })
})

test('a lesson names the color on the right of the chosen cube', async ({ page, lessons, stored }) => {
  await stored.seed({ centers: MIRRORED, place: { station: 3, page: 1 } })
  await lessons.open('#/lernen/3')
  await expect(page.getByText('Also gehört die Ecke zwischen Grün und Rot.')).toBeVisible()
})

test('the sheet shows its pictures and examples in the chosen colors, also after closing an example', async ({
  cube,
  cheatsheet,
  stored,
}) => {
  await cheatsheet.openSheet()
  const picture = cheatsheet.station('3. Der Fahrstuhl').getByTestId('cube-picture')
  const example = cheatsheet.tryOut('Der Fahrstuhl')
  const look = async () => {
    const still = (await picture.screenshot()).toString('base64')
    await example.click()
    await expect(cheatsheet.close).toBeVisible()
    const tried = await cube.screenshot()
    await cheatsheet.close.click()
    await expect(example).toBeVisible()
    return { still, tried, closed: await cube.screenshot() }
  }
  const standard = await look()
  await stored.replace({ centers: MIRRORED })
  const mirrored = await look()
  expect.soft(mirrored.still).not.toBe(standard.still)
  expect.soft(mirrored.tried).not.toBe(standard.tried)
  expect.soft(mirrored.closed).not.toBe(standard.closed)
})
