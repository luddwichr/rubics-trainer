import { FLOWER_ONE_TURN_AWAY, ONE_TURN_LEFT } from '../test-data/cubes'
import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const answer = (page: Page, name: 'Ja' | 'Nein') =>
  page.getByRole('group', { name: 'Soll Konfetti fliegen?' }).getByRole('radio', { name })
async function choose(page: Page, name: 'Ja' | 'Nein') {
  await page.goto('./#/einstellungen')
  await answer(page, name).check()
}

test('HIDDEN the default is "Ja", and the choice stays over a reload and "Sterne löschen"', async ({
  page,
  settings,
  stored,
}) => {
  await stored.seed({ stars: [0, 1], readsAloud: false })
  await settings.openSettings()
  await expect(answer(page, 'Ja')).toBeChecked()
  await answer(page, 'Nein').check()
  await page.reload()
  await expect(answer(page, 'Nein')).toBeChecked()
  await expect(settings.readsAloud('Nein'), 'the other setting').toBeChecked()
  await settings.remove.click()
  await settings.confirm.click()
  await expect(settings.starCount(0)).toBeVisible()
  await page.reload()
  await expect(answer(page, 'Nein')).toBeChecked()
  await answer(page, 'Ja').check()
  await page.reload()
  await expect(answer(page, 'Ja')).toBeChecked()
})

for (const name of ['Ja', 'Nein'] as const) {
  const check = async (animations: () => Promise<number>) => {
    if (name === 'Ja') {
      await expect.poll(animations).toBeGreaterThan(50)
    } else {
      expect(await animations()).toBeLessThan(20)
    }
  }

  test(`HIDDEN "${name}" counts in "Spielen", without a reload`, async ({ page, app, cube, play, stored }) => {
    await stored.seed({ play: { state: ONE_TURN_LEFT } })
    await choose(page, name)
    await app.back.click()
    await app.entry('Spielen').click()
    await expect(play.mixedText).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await cube.press('U')
    await expect(page.getByText('Juhu, du hast es geschafft')).toBeVisible()
    await check(app.countAnimations)
  })

  test(`HIDDEN "${name}" counts after an exercise, which still wins a star`, async ({
    page,
    app,
    cube,
    lessons,
    stored,
  }) => {
    await stored.seed({ place: { station: 1, exercise: { state: FLOWER_ONE_TURN_AWAY } } })
    await choose(page, name)
    await lessons.open('#/lernen/1/ueben')
    await expect(lessons.exerciseText).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await cube.press("R'")
    await expect(page.getByText('Das hast du ganz ohne Tipp geschafft!')).toBeVisible()
    await check(app.countAnimations)
    await lessons.open('#/lernen')
    await expect(lessons.star(1, 'ohne Tipp geschafft')).toBeVisible()
  })

  test(`HIDDEN "${name}" counts after the first station`, async ({ page, app, lessons }) => {
    await choose(page, name)
    await lessons.open('#/lernen/0')
    for (let n = 1; n < 8; n++) {
      await expect(lessons.pageDots(n)).toBeVisible()
      await lessons.next.click()
    }
    await expect(lessons.pageDots(8)).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await lessons.next.click()
    await expect(app.title).toHaveText('1. Die Blume')
    await check(app.countAnimations)
  })

  test(`HIDDEN "${name}" counts in "Mein Würfel"`, async ({ page, app, cube, myCube, stored }) => {
    await stored.seed({ mine: { state: ONE_TURN_LEFT } })
    await choose(page, name)
    await myCube.openStart()
    await myCube.goOn.click()
    await expect(myCube.turn).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await cube.press('U')
    await expect(myCube.solvedText).toBeVisible()
    await check(app.countAnimations)
  })
}
