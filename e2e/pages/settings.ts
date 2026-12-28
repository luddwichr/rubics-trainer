import { View } from './view'

/** "Einstellungen" */
export class Settings extends View {
  readonly reading = this.page.getByRole('group', { name: 'Soll Pippa automatisch vorlesen?' })
  readonly centers = this.page.getByRole('combobox', { name: 'Welche Farben sind rechts, hinten und links?' })
  readonly remove = this.button('Sterne löschen')
  readonly keep = this.button('Nein, behalten')
  readonly confirm = this.button('Ja, löschen')
  readonly question = this.page.getByText('Willst du wirklich alle Sterne löschen?')

  async openSettings() {
    await this.open('#/einstellungen')
  }

  starCount(count: number) {
    return this.page.getByText(`Du hast ${count} von 9 Sternen.`)
  }

  /** The answer to whether the mouse reads by itself */
  readsAloud(answer: 'Ja' | 'Nein') {
    return this.reading.getByRole('radio', { name: answer })
  }
}
