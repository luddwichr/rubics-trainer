import type { Page } from '@playwright/test'
import type { Color, State } from '../../src/app/cube'

export const KEY = 'wuerfelmaus'

/**
 * What the app remembers in the browser.
 * Some journeys compare what the app itself has stored with this format, marked with "the format of the seeds".
 * Otherwise all seeded tests would fail in confusing ways, or prove nothing, after a change of the format.
 */
interface Stored {
  stars?: number[]
  smiles?: number[]
  readsAloud?: boolean
  /** The middles of the real cube */
  centers?: readonly Color[]
  play?: { state: State; guide?: unknown }
  mine?: { state: State; guide?: unknown } | null
  /** The real cube while it is photographed and painted */
  draft?: { state: State; photos: readonly unknown[]; painted: readonly number[] } | null
  /** Where the user stopped in the lessons */
  place?: { station: number; page?: number; exercise?: { state: State; guide?: unknown; usedTip?: boolean } } | null
}

export class StoredData {
  readonly page: Page

  constructor(page: Page) {
    this.page = page
  }

  /** What an earlier visit has left. Call it before the first page opens. */
  async seed(data: Stored) {
    await this.page.addInitScript(
      ([key, value]) => {
        // A reload runs this again, and must keep what the app has stored meanwhile.
        if (localStorage.getItem(key) === null) {
          localStorage.setItem(key, value)
        }
      },
      [KEY, JSON.stringify(data)] as const,
    )
  }

  /** Replaces everything, and opens the page again as if it was the next visit. */
  async replace(data: Stored) {
    await this.page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(data)] as const)
    await this.page.reload()
  }

  async read() {
    return JSON.parse((await this.raw()) ?? '{}') as Stored
  }

  raw() {
    return this.page.evaluate((key) => localStorage.getItem(key), KEY)
  }

  /** The cube of the exercise that the app has kept */
  async exerciseCube() {
    return (await this.read()).place?.exercise?.state
  }

  /** The cube of "Spielen" */
  async playCube() {
    return (await this.read()).play?.state
  }
}
