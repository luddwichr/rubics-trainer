import { Turns } from './turns'

/** "Spielen", with the card that shows the trick of the current station */
export class Play extends Turns {
  readonly mix = this.button('Mischen')
  readonly cardToggle = this.button('Merkzettel')
  readonly mixedText = this.page.getByText('Als Nächstes kommt:')
  readonly tidyText = this.page.getByText('Hier ist alles ordentlich')
  /** The moves on the card, each a picture with words */
  readonly cardMoves = this.page.getByRole('listitem').filter({ has: this.page.getByRole('img') })

  /** The heading of the card for a station, like "3. Der Fahrstuhl" */
  card(title: string) {
    return this.page.getByRole('heading', { name: title })
  }

  progress(done: number) {
    return this.page.getByRole('list', { name: `${done} von 8 geschafft` })
  }
}
