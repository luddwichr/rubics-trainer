import { expect } from '@playwright/test'
import type { StoredData } from '../support/stored-data'
import { edgesInSight } from '../support/in-sight'
import { Turns } from './turns'

/** The list of all stations, the pages of a station, and its exercise */
export class Lessons extends Turns {
  readonly stations = this.page.getByRole('listitem')
  readonly next = this.button('Weiter')
  readonly pageBack = this.button('Zurück')
  readonly startExercise = this.button('Jetzt du!')
  readonly explain = this.button('Erklären')
  readonly exerciseText = this.page.getByText('Jetzt bist du dran!')
  readonly trickName = this.page.getByRole('heading', { level: 2 })

  stationLink(station: number) {
    return this.stations.nth(station).getByRole('link')
  }

  star(station: number, name: 'noch offen' | 'geschafft' | 'ohne Tipp geschafft') {
    return this.stations.nth(station).getByRole('img', { name, exact: true })
  }

  /** The dots that show which page of a station is open */
  pageDots(page: number) {
    return this.page.getByRole('list', { name: `Seite ${page} von` })
  }

  /** Opens a station the way a child does, from the list of all stations. */
  async openStation(station: number) {
    await this.open('#/lernen')
    await this.stationLink(station).click()
  }

  async goToLastPage() {
    await expect(this.pageDots(1)).toBeVisible()
    while (await this.goOn()) {
      // Every page is drawn once.
    }
  }

  /** Goes on to the next page, if there is one. */
  async goOn() {
    const hasNext = await this.next.isVisible()
    if (hasNext) {
      await this.tapQuickly(this.next)
    }
    return hasNext
  }

  /** Goes on until the page asks for this move. */
  async goToMove(words: string) {
    while (!(await this.words.filter({ hasText: words }).isVisible())) {
      await this.tapQuickly(this.next)
    }
  }

  /**
   * Makes the first turn of an exercise and returns the cube after it.
   * Not for station 1, because one turn can be enough to finish a random cube there.
   */
  async makeFirstTurn(stored: StoredData) {
    await this.tip.click()
    await this.turn.click()
    await expect(this.undo).toBeEnabled()
    return stored.exerciseCube()
  }

  async askForTip() {
    await this.tip.click()
    await expect(this.turn).toBeVisible()
  }

  /** Makes the next move of a trick, in which no move comes twice in a row at the start. */
  async turnOnce() {
    const before = await this.words.innerText()
    await this.tapQuickly(this.turn)
    await expect.poll(() => this.words.innerText(), { intervals: [20] }).not.toBe(before)
  }

  /** Which parts of the page of a trick the user can see */
  async partsInSight() {
    // On these pages, the text comes last.
    const text = this.page.getByTestId('panel').getByRole('paragraph').last()
    const [moves, { top }] = await Promise.all([this.movesInSight(), edgesInSight(text)])
    return { ...moves, startOfText: top }
  }
}
