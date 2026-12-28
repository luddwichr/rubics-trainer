import type { CubeView } from './cube-view.ts'

/** What main.ts gives to each view */
export interface App {
  cube: CubeView
  panel: HTMLElement
  stage: HTMLElement
  /** Opens another view by its address, like "/lernen". */
  go: (path: string) => void
  /** Ends what the raven says. */
  quiet: () => void
}

/** Cleans up when another view takes over. */
export type Leave = () => void
