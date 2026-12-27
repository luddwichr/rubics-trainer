import { expect } from '@playwright/test'
import { RAVEN_TEXTS } from '../../test-data/app'
import { movementOf } from '../support/movement'
import { View } from './view'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** What is around the cube: the tree, the butterfly and the raven */
export class Scenery extends View {
  readonly tree = this.page.getByTestId('tree')
  readonly butterfly = this.page.getByTestId('butterfly')
  readonly raven = this.button('Rabe')
  /** The sentence that the raven says right now. Only an element without any text around it counts. */
  readonly ravenSentence = this.page.getByText(new RegExp(`^(${RAVEN_TEXTS.map(escape).join('|')})$`))

  /** Everything on the page except the bar */
  movement = () => movementOf(this.page.getByRole('main'))
  treeMovement = () => movementOf(this.tree)

  /**
   * Skips the rest of the butterfly, follows its whole way in no time, and lets it land.
   * Returns the places on its way.
   * Needs `page.clock.install()` before the first page opens.
   */
  async followButterfly() {
    const flight = await this.waitForFlight()
    return flight.evaluate(
      async (animation, butterfly) => {
        const duration = Number(animation!.effect!.getComputedTiming().duration)
        const places = Array.from({ length: 40 }, (_, i) => {
          animation!.currentTime = (duration * i) / 40
          const { x, y, width, height } = butterfly!.getBoundingClientRect()
          return { x, y, width, height }
        })
        animation!.finish()
        await animation!.finished
        return places
      },
      await this.butterfly.elementHandle(),
    )
  }

  /** The butterfly flies as long as an animation moves it. The one of its wings never ends, so that does not count. */
  private async waitForFlight() {
    const findFlight = () =>
      this.butterfly.evaluateHandle((butterfly) =>
        document.getAnimations().find(({ effect }) => {
          const { target } = effect as KeyframeEffect
          return target?.contains(butterfly) && effect!.getComputedTiming().iterations !== Infinity
        }),
      )
    let flight = await findFlight()
    await expect(async () => {
      await this.skipRest()
      flight = await findFlight()
      expect(await flight.evaluate((found) => found !== undefined)).toBe(true)
    }).toPass()
    return flight
  }

  /** Goes on to a time when the butterfly has rested long enough. */
  skipRest = () => this.page.clock.fastForward(3000)

  /** Taps the raven inside the page, which is much faster than a real tap. Returns what it says, and where. */
  async tapRavenQuickly() {
    await this.raven.evaluate((raven: HTMLElement) => raven.click())
    return this.ravenSentence.evaluate((sentence) => {
      const { x, y, width, height } = sentence.getBoundingClientRect()
      return { sentence: sentence.textContent, box: { x, y, width, height } }
    })
  }

  /** Spreads the random choices of the app evenly, so that the raven soon has said everything. */
  async spreadRandomNumbers() {
    await this.page.addInitScript(() => {
      let last = 0
      Math.random = () => (last = (last + 0.618034) % 1)
    })
  }
}
