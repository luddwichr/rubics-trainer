import type { Locator, Page } from '@playwright/test'

/** A part of the app that a test works with */
export class View {
  readonly page: Page

  constructor(page: Page) {
    this.page = page
  }

  /** Opens a view by its address, like '#/lernen', or the start page. */
  async open(address = '') {
    await this.page.goto(`./${address}`)
  }

  button(name: string) {
    return this.page.getByRole('button', { name, exact: true })
  }

  /** Taps inside the page. Much faster than a real tap, but without its checks, so only for long ways. */
  protected async tapQuickly(button: Locator) {
    await button.evaluate((node: HTMLElement) => node.click())
  }
}
