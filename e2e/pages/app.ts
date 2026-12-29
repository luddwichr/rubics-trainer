import { View } from './view'

/** What every view has: the bar, the panel and what the mouse says */
export class App extends View {
  readonly bar = this.page.getByRole('banner')
  readonly title = this.page.getByRole('heading', { level: 1 })
  readonly back = this.page.getByRole('link', { name: 'Zurück' })
  readonly panel = this.page.getByTestId('panel')
  readonly loading = this.page.getByText('Die App lädt.')
  readonly readAloud = this.button('Vorlesen')
  readonly update = this.button('Aktualisieren')
  readonly focusedInPanel = this.panel.locator(':focus')

  /** An entry of the start page, like "Lernen" */
  entry(name: string) {
    return this.page.getByRole('link', { name })
  }

  /** The titles in the menu of the start page */
  menuTitles() {
    const titles = ['Lernen', 'Spielen', 'Mein Würfel', 'Merkzettel']
    return titles.map((title) => this.page.getByRole('navigation').getByText(title, { exact: true }))
  }

  scrollPanel = (to: number | 'end') =>
    this.panel.evaluate((node, top) => node.scrollTo(0, top === 'end' ? node.scrollHeight : top), to)

  panelScroll = () => this.panel.evaluate((node) => node.scrollTop)

  /** How much of the panel only shows up after scrolling, in pixels */
  hiddenHeight = () => this.panel.evaluate((node) => node.scrollHeight - node.clientHeight)

  /**
   * The parts of the bar and the panel whose content is wider than they are. The scenery reaches over its edge on
   * purpose.
   */
  tooWide = () =>
    this.bar.or(this.panel).evaluateAll((roots) =>
      roots
        .flatMap((root) => [root, ...root.querySelectorAll('*')])
        .filter(
          (node) =>
            node instanceof HTMLElement &&
            node.scrollWidth > node.clientWidth + 1 &&
            getComputedStyle(node).display !== 'inline',
        )
        .map((node) => node.outerHTML.slice(0, 80)),
    )

  /** How much moves on the page. Only the confetti makes this a large number. */
  countAnimations = () => this.page.evaluate(() => document.getAnimations().length)

  /** Sizes are only final with the font of the app. */
  waitForFont = () => this.page.evaluate(async () => void (await document.fonts.ready))

  /** Takes the keyboard focus away, and with it the ring around what had it. */
  blur = () => this.page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

  /** Two taps so quick that the page has not reacted to the first one yet */
  tapBackTwice = () =>
    this.back.evaluate((link: HTMLElement) => {
      link.click()
      link.click()
    })

  /** The user leaves the app without closing it, or comes back. */
  setHidden = (isHidden: boolean) =>
    this.page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
      const state = hidden ? 'hidden' : 'visible'
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      document.dispatchEvent(new Event('visibilitychange'))
    }, isHidden)

  historyLength = () => this.page.evaluate(() => history.length)
}
