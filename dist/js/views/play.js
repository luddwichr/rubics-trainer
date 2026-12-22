import { SOLVED, isSolved, scramble } from '../cube.js'
import { Game } from '../game.js'
import { LESSONS } from '../lessons.js'
import { load, save } from '../store.js'
import { SAY, nextText } from '../texts.js'
import { button, confetti } from '../ui.js'

export function showPlay({ cube, panel }) {
  const saved = load('play')
  let wasMixed = Boolean(saved && !isSolved(saved.state))
  const mix = (kind = 'plain') =>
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
      path: true,
      idleText: ({ stage }) => [nextText(LESSONS[stage].title), LESSONS[stage].goal],
      doneText: () => (wasMixed ? SAY.playDone : SAY.playTidy),
      onDone: () => wasMixed && confetti(),
      onChange: (state, guide) => save('play', { state, guide }),
      doneButtons: () => [mix('main')],
      moreButtons: () => [button('Umdrehen', () => game.make('x2'), { iconName: 'flip' }), mix()],
    },
  )
  return () => game.stop()
}
