import { View } from './view'

/** "Über die App" */
export class About extends View {
  readonly titles = this.page.getByRole('heading', { level: 2 })
  readonly keys = this.page.getByRole('listitem')

  readonly copy = this.button('Daten kopieren')
  readonly status = this.page.getByRole('status')
  readonly data = this.page.getByRole('textbox', { name: 'Kopiere die Daten von Hand:' })

  readonly search = this.button('Nach Updates suchen')
  readonly searching = this.button('Suche läuft')

  async openAbout() {
    await this.open('#/ueber')
  }

  title(name: string) {
    return this.titles.filter({ hasText: name })
  }

  async copyData() {
    await this.title('Fehler melden').click()
    await this.copy.click()
  }

  async searchForUpdate() {
    await this.title('Version').click()
    await this.search.click()
  }

  /** The server only answers a search when the test says so. Call it before the first page opens. */
  async delaySearch() {
    await this.page.addInitScript(() => {
      const counter = window as unknown as { searches: number }
      counter.searches = 0
      ServiceWorkerRegistration.prototype.update = function () {
        counter.searches++
        return new Promise((resolve) => addEventListener('answer', () => resolve(this), { once: true }))
      }
    })
    return {
      answer: () => this.page.evaluate(() => void dispatchEvent(new Event('answer'))),
      count: () => this.page.evaluate(() => (window as unknown as { searches: number }).searches),
    }
  }

  /** How much moves in the button, like the ring that shows that the app is busy */
  countSearchAnimations = () => this.searching.evaluate((node) => node.getAnimations({ subtree: true }).length)

  /** The browser has no clipboard, like every one does without HTTPS. Call it before the first page opens. */
  async removeClipboard() {
    await this.page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
    })
  }

  async openAllEntries() {
    for (const title of await this.titles.all()) {
      await title.click()
    }
  }
}
