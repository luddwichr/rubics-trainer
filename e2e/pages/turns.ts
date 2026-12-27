import { expect, test } from '@playwright/test'
import { movementOf } from '../support/movement'
import { edgesInSight } from '../support/in-sight'
import { KEY, StoredData } from '../support/stored-data'
import { View } from './view'

/** The buttons, pictures and words that lead through moves, in lessons, exercises, plays and on the sheet */
export class Turns extends View {
  readonly tip = this.button('Tipp')
  readonly turn = this.button('Dreh!')
  readonly undo = this.button('Zug zurück')
  readonly restart = this.button('Neu anfangen')
  readonly again = this.button('Noch einmal')
  /** The pictures of the moves together with the words */
  readonly moves = this.page.getByTestId('moves')
  readonly pictures = this.moves.getByRole('img')
  /** What the next move is called, or "Geschafft!". Above it, long tricks also say which round it is. */
  readonly words = this.moves.getByRole('paragraph').last()

  async movesInSight() {
    const [pictures, words] = await Promise.all([edgesInSight(this.moves.getByRole('list')), edgesInSight(this.words)])
    return { pictures: pictures.top && pictures.bottom, words: words.top && words.bottom }
  }

  /** How the picture of each move is set off from the others, for example the next one by its border */
  pictureLooks = () =>
    this.moves.getByRole('listitem').evaluateAll((items) =>
      items.map((item) => {
        const { opacity, borderColor, backgroundColor, outline, boxShadow } = getComputedStyle(item)
        return [opacity, borderColor, backgroundColor, outline, boxShadow].join(' ')
      }),
    )

  /** Presses a key and waits for the end of the turn, because the cube ignores keys while it turns. */
  async turnByKey(key: string) {
    const stored = new StoredData(this.page)
    const before = await stored.raw()
    await this.page.keyboard.press(key)
    await expect.poll(() => stored.raw(), { intervals: [20] }).not.toBe(before)
  }

  /** Follows the tips of the mouse until the text appears. */
  async turnUntil(text: string) {
    // A whole cube takes longer than the usual 30 seconds on a small CI machine.
    test.slow()
    const end = this.page.getByText(text)
    for (let i = 0; i < 900 && !(await end.isVisible()); i++) {
      await end.or(this.turn).or(this.tip).first().waitFor()
      // Clicks inside the page are much faster than hundreds of real ones.
      await this.page.evaluate(async (lastText) => {
        // Every turn needs several frames, so they come as fast as the page can draw them, and not 60 times a second.
        const original = window.requestAnimationFrame
        let now = performance.now() * 100
        window.requestAnimationFrame = (callback) => window.setTimeout(() => callback((now += 1000)))
        for (let n = 0; n < 100 && !document.body.textContent.includes(lastText); n++) {
          const buttons = [...document.querySelectorAll('button')]
          buttons.find(({ textContent }) => textContent === 'Dreh!' || textContent === 'Tipp')?.click()
          // One click per frame, right after the frame.
          // A click during it can miss the end of a turn and lose a frame.
          await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
        }
        window.requestAnimationFrame = original
      }, text)
    }
    await expect(end).toBeVisible()
  }

  /**
   * Taps "Dreh!" and another button while the cube is still turning, then waits until the turn would have ended.
   * Returns what was stored right after the second tap.
   */
  async tapDuringTurn(name: string) {
    await expect(this.turn).toBeVisible()
    return this.page.evaluate(
      async ([second, key]) => {
        const click = (text: string) =>
          [...document.querySelectorAll('button')].find(({ textContent }) => textContent === text)!.click()
        click('Dreh!')
        await new Promise(requestAnimationFrame)
        click(second)
        const stored = localStorage.getItem(key)
        for (let frame = 0; frame < 20; frame++) {
          await new Promise(requestAnimationFrame)
        }
        return stored
      },
      [name, KEY] as const,
    )
  }

  /**
   * Where the arrow in the picture of a move is, and where the squares of the cube are.
   * Nothing names the parts of a picture, but the squares are rectangles and the arrow is not.
   */
  async pictureOf(move: string) {
    const picture = this.pictures.and(this.page.getByRole('img', { name: move })).first()
    const edges = (shape: 'rect' | 'path') =>
      picture.locator(shape).evaluateAll((nodes) => {
        const boxes = nodes.map((node) => node.getBoundingClientRect())
        return { left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)) }
      })
    return { arrow: await edges('path'), squares: await edges('rect') }
  }

  movementOf = (name: string) => movementOf(this.button(name))
}
