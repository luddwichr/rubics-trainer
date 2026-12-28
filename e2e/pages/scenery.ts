import { RAVEN_TEXTS } from '../../src/app/texts'
import { movementOf } from '../support/movement'
import { View } from './view'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** What is around the cube: the tree and the raven */
export class Scenery extends View {
  readonly tree = this.page.getByTestId('tree')
  readonly raven = this.button('Rabe')
  /** The sentence that the raven says right now. Only an element without any text around it counts. */
  readonly ravenSentence = this.page.getByText(new RegExp(`^(${RAVEN_TEXTS.map(escape).join('|')})$`))

  /** Everything on the page except the bar */
  movement = () => movementOf(this.page.getByRole('main'))
  treeMovement = () => movementOf(this.tree)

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
