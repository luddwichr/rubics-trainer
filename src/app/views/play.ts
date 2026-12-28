import { SOLVED, isSolved, scramble } from '../cube.ts'
import { Game } from '../game.ts'
import { LESSONS } from '../lessons.ts'
import { load, save } from '../store.ts'
import { SAY, nextText } from '../texts.ts'
import { button, confetti } from '../ui.ts'
import type { App, Leave } from '../view.ts'

export function showPlay({ cube, panel }: App): Leave {
  const saved = load('play')
  let wasMixed = Boolean(saved && !isSolved(saved.state))
  const mix = (kind: 'plain' | 'main' = 'plain') =>
    button(
      'Mischen',
      () => {
        wasMixed = true
        game.mix(scramble())
      },
      { kind, iconName: 'mix' },
    )
  const game = new Game(
    { cube, panel },
    {
      state: saved?.state ?? SOLVED,
      saved: saved?.guide,
      showsPath: true,
      hasCard: true,
      idleText: ({ stage }) => {
        const { title, goal } = LESSONS[stage]!
        return [nextText(title), goal]
      },
      doneText: () => (wasMixed ? SAY.playDone : SAY.playTidy),
      onDone: () => wasMixed && confetti(),
      onChange: (state, guide) => save('play', { state, guide }),
      doneButtons: () => [mix('main')],
      moreButtons: () => [mix()],
    },
  )
  return () => game.stop()
}
