import { Turns } from './turns'

/** "Merkzettel": all tricks on one page, to read, to try and to print */
export class Cheatsheet extends Turns {
  readonly stations = this.page.getByRole('listitem').filter({ has: this.page.getByRole('heading', { level: 2 }) })
  readonly examples = this.page.getByRole('button', { name: 'Ausprobieren' })
  readonly helps = this.page.getByRole('button', { name: 'Klappt es nicht?' })
  readonly close = this.button('Schließen')
  /** The pictures of all moves on the sheet */
  readonly movePictures = this.stations.getByRole('img')

  async openSheet() {
    await this.open('#/merkzettel')
  }

  station(title: string) {
    return this.stations.filter({ has: this.page.getByRole('heading', { level: 2, name: title }) })
  }

  async scrollToStation(title: string) {
    await this.station(title).evaluate((station) => station.scrollIntoView())
  }

  /** The button that lets the user try an example on the cube, like "Der Fahrstuhl" */
  tryOut(name: string) {
    return this.button(`Ausprobieren: ${name}`)
  }

  /** Counts how often the app asks the browser to print. Call it before the first page opens. */
  async watchPrinting() {
    await this.page.addInitScript(() => {
      Object.assign(window, { prints: 0 })
      window.print = () => {
        ;(window as unknown as { prints: number }).prints++
      }
    })
    return () => this.page.evaluate(() => (window as unknown as { prints: number }).prints)
  }

  /** Taps "Dreh!" for the only turn of an example, and once more as soon as "Noch einmal" has taken its place. */
  tapTurnOnceTooMany = () =>
    this.page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const find = (text: string) =>
            [...document.querySelectorAll('button')].find(({ textContent }) => textContent === text)
          new MutationObserver((_, observer) => {
            const again = find('Noch einmal')
            if (again) {
              observer.disconnect()
              again.click()
              resolve()
            }
          }).observe(document.body, { childList: true, subtree: true })
          find('Dreh!')!.click()
        }),
    )
}
