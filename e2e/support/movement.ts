import type { Locator } from '@playwright/test'

/** Whether something in this part of the page is animated. Transitions, like those of a button, do not count. */
export const movementOf = (part: Locator) =>
  part.evaluate((node) => {
    const animations = node.getAnimations({ subtree: true }).filter((one) => !(one instanceof CSSTransition))
    const isEndless = animations.some((one) => one.effect?.getComputedTiming().iterations === Infinity)
    return isEndless ? 'forever' : animations.length ? 'for a moment' : 'still'
  })
