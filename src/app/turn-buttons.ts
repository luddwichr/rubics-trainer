// The round arrows next to the cube, for views in which the user turns the whole cube freely.

import type { Move } from './cube.ts'
import { el, icon } from './ui.ts'
import type { IconName } from './ui.ts'

const ARROWS: { side: IconName; label: string; move: Move }[] = [
  { side: 'left', label: 'Würfel nach links drehen', move: 'y' },
  { side: 'right', label: 'Würfel nach rechts drehen', move: "y'" },
]

/**
 * Puts the arrows next to the cube.
 * Returns how to remove them again.
 */
export function addTurnButtons(canvas: HTMLCanvasElement, turn: (move: Move) => void) {
  const arrows = ARROWS.map(({ side, label, move }) =>
    el(
      'button',
      { type: 'button', class: `turn-whole ${side}`, 'aria-label': label, onclick: () => turn(move) },
      icon(side),
    ),
  )
  canvas.after(...arrows)
  return () => arrows.forEach((arrow) => arrow.remove())
}
