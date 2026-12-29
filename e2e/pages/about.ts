import { View } from './view'

/** "Über die App" */
export class About extends View {
  readonly titles = this.page.getByRole('heading', { level: 2 })
  readonly keys = this.page.getByRole('listitem')

  readonly copy = this.button('Daten kopieren')
  readonly status = this.page.getByRole('status')
  readonly data = this.page.getByRole('textbox', { name: 'Kopiere die Daten von Hand:' })

  readonly search = this.button('Nach Updates suchen')

  async openAbout() {
    await this.open('#/ueber')
  }

  title(name: string) {
    return this.titles.filter({ hasText: name })
  }

  async copyData() {
    await this.title('Fehler finden').click()
    await this.copy.click()
  }

  async searchForUpdate() {
    await this.title('Version').click()
    await this.search.click()
  }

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
