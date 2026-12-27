import type { Locator } from '@playwright/test'

/**
 * Which edges of a part the user sees.
 * An edge does not count when it is scrolled out of sight, or when the bar with the buttons is in front of it.
 */
export const edgesInSight = (part: Locator) =>
  part.evaluate((node) => {
    const { left, width, top, bottom } = node.getBoundingClientRect()
    const isOnTop = (y: number) => node.contains(document.elementFromPoint(left + width / 2, y))
    return { top: isOnTop(top + 1), bottom: isOnTop(bottom - 1) }
  })
