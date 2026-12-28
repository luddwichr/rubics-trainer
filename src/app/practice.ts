import type { CubeView } from './cube-view.ts'
import type { Move } from './cube.ts'

/**
 * Lets the user make a series of moves on the cube, by swipe or with turn().
 * All other moves swing back.
 */
export class Practice {
  cube: CubeView
  moves: readonly Move[]
  onMove: () => void
  done = 0

  constructor(cube: CubeView, moves: readonly Move[], onMove: () => void) {
    this.cube = cube
    this.moves = moves
    this.onMove = onMove
    cube.canTurn = !this.isFinished
    cube.accepts = (move) => move === this.next
    cube.onMove = () => this.count()
  }

  /** Undefined once all moves are made */
  get next() {
    return this.moves[this.done]
  }

  get isFinished() {
    return this.next === undefined
  }

  /** Makes the next move for the user. */
  async turn() {
    if (this.next && !this.cube.isBusy && (await this.cube.play([this.next]))) {
      this.count()
    }
  }

  count() {
    this.done++
    this.cube.canTurn = !this.isFinished
    this.onMove()
  }
}
