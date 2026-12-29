import { expect, test } from './fixtures'

test.beforeEach(({ sound }) => sound.watch())

test('reads aloud what the mouse says, also in two parts', async ({ app, sound }) => {
  await app.open('#/lernen/3/ueben')
  await app.readAloud.click()
  await expect.poll(sound.countPlayed).toBe(2)
})

test('reads the first text after the first tap, because browsers allow no sound before', async ({ app, sound }) => {
  await app.open()
  await expect(app.readAloud).toBeVisible()
  expect(await sound.countPlayed()).toBe(0)
  await app.title.click()
  await expect.poll(sound.countPlayed).toBe(1)
})

test('reads a new text by itself, but not again when the page is only drawn anew', async ({ lessons, sound }) => {
  await lessons.open('#/lernen/1')
  const recordings = sound.listRequests()
  await lessons.next.click()
  await expect.poll(sound.countPlayed).toBe(1)
  await lessons.turn.click()
  await expect(lessons.words).toHaveText('Geschafft!')
  await lessons.next.click()
  await expect.poll(sound.countPlayed).toBe(2)
  expect(recordings, 'no recording twice').toEqual([...new Set(recordings)])
})

test('on a page without turns, "Weiter" calls for a tap once the mouse has read to the end', async ({
  page,
  app,
  lessons,
  sound,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await lessons.open('#/lernen/0')
  await lessons.next.click()
  await expect(lessons.pageDots(2)).toBeVisible()
  await expect.poll(sound.countPlayed).toBe(1)
  expect(await lessons.movementOf('Weiter')).toBe('still')

  await test.step('not when "Vorlesen" interrupts the reading', async () => {
    await app.readAloud.click()
    await expect.poll(sound.countPlayed).toBe(2)
    expect(await lessons.movementOf('Weiter')).toBe('still')
  })

  await test.step('after "Vorlesen" has read to the end', async () => {
    await sound.skipToEnd()
    await expect.poll(() => lessons.movementOf('Weiter')).toBe('forever')
  })

  await test.step('after the mouse has read the next page by itself', async () => {
    await lessons.next.click()
    await expect(lessons.pageDots(3)).toBeVisible()
    expect(await lessons.movementOf('Weiter')).toBe('still')
    await sound.skipToEnd()
    await expect.poll(() => lessons.movementOf('Weiter')).toBe('forever')
  })
})

test('pauses the reading while the app is hidden, and goes on where it stopped', async ({ app, sound }) => {
  await app.open()
  await app.readAloud.click()
  await expect.poll(sound.countPlayed).toBe(1)
  await expect.poll(sound.isRunning).toBe(true)
  await app.setHidden(true)
  await expect.poll(sound.isRunning).toBe(false)
  await app.setHidden(false)
  await expect.poll(sound.isRunning).toBe(true)
  expect(await sound.countPlayed(), 'does not start over').toBe(1)
})

test('a text that starts while the app is hidden waits until the user comes back', async ({ app, sound }) => {
  await app.open()
  await app.readAloud.click()
  await expect.poll(sound.countPlayed).toBe(1)
  await app.setHidden(true)
  const resumes = await sound.countResumes()
  await app.readAloud.dispatchEvent('click')
  await expect.poll(sound.countPlayed).toBe(2)
  expect(await sound.countResumes()).toBe(resumes)
  await expect.poll(sound.isRunning).toBe(false)
  await app.setHidden(false)
  await expect.poll(sound.isRunning).toBe(true)
})

test('the sound only runs while something is being read', async ({ app, sound }) => {
  await app.open()
  await app.readAloud.click()
  await expect.poll(sound.isRunning).toBe(true)

  await test.step('not after the end of the text', async () => {
    await sound.skipToEnd()
    await expect.poll(sound.isRunning).toBe(false)
  })

  await test.step('not when the user comes back', async () => {
    const resumes = await sound.countResumes()
    await app.setHidden(true)
    await app.setHidden(false)
    expect(await sound.countResumes()).toBe(resumes)
  })

  await test.step('not after a tap that reads nothing', async () => {
    const runs = await sound.countRuns()
    await app.title.click()
    await expect.poll(sound.countRuns).toBe(runs + 1)
    await expect.poll(sound.isRunning).toBe(false)
  })

  await test.step('not after the user has left in the middle of the text', async () => {
    await app.readAloud.click()
    await expect.poll(sound.countPlayed).toBe(2)
    await expect.poll(sound.isRunning).toBe(true)
    await app.entry('Merkzettel').click()
    await expect(app.title).toHaveText('Merkzettel')
    await expect.poll(sound.isRunning).toBe(false)
    expect(await sound.countPlayed(), 'the sheet has nothing to read').toBe(2)
  })
})

test.describe('when a recording cannot be loaded', () => {
  test.use({ expectedMessage: /^Failed to load resource: net::ERR_FAILED \S+\/audio\/\w+\.mp3$/ })

  test('the user can still read the text and go on, and hears the next one that loads', async ({
    lessons,
    app,
    sound,
  }) => {
    const recordings = sound.listRequests()
    const bringBack = await sound.loseRecordings()
    await lessons.open('#/lernen/1')
    await app.readAloud.click()
    await expect.poll(() => recordings.length).toBeGreaterThan(0)
    await lessons.next.click()
    await expect(lessons.pageDots(2)).toBeVisible()
    await lessons.turn.click()
    await expect(lessons.words).toHaveText('Geschafft!')
    expect(await sound.countPlayed()).toBe(0)
    expect(await sound.countRuns()).toBeGreaterThan(0)
    await expect.poll(sound.isRunning, 'the sound does not run in vain').toBe(false)

    await bringBack()
    await app.readAloud.click()
    await expect.poll(sound.countPlayed).toBe(1)
  })
})
