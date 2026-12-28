// Remembers settings, stars, unfinished cubes and the place in the lessons in the browser.
// Without storage, for example in a private window, the app still works, but forgets everything on a reload.

import { CENTERS } from './cube.ts'
import type { Color, State } from './cube.ts'
import type { Draft } from './draft.ts'
import type { SavedGuide } from './guide.ts'

export interface SavedCube {
  state: State
  guide?: SavedGuide | undefined
}
export interface Exercise extends SavedCube {
  usedTip?: boolean
}
interface Place {
  page?: number
  exercise?: Exercise
}
interface Stored {
  readsAloud: boolean
  /** The middles of the user's real cube, in the order of the sides */
  centers: readonly Color[]
  stars: number[]
  smiles: number[]
  place: (Place & { station: number }) | null
  /** The cube of "Spielen" */
  play: SavedCube
  /** The user's real cube, while it is solved */
  mine: SavedCube | null
  /** The user's real cube, while it is photographed and painted. If there is one, it is newer than the other. */
  draft: Draft | null
}

const KEY = 'wuerfelmaus'

let unsaved: Partial<Stored> | null = null // everything, once the browser refuses to store it

function read(): Partial<Stored> {
  if (unsaved) {
    return unsaved
  }
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null) ?? {}
  } catch {
    return {}
  }
}

export const load = <Name extends keyof Stored>(name: Name) => read()[name] ?? undefined

export function save<Name extends keyof Stored>(name: Name, value: Stored[Name]) {
  const all = { ...read(), [name]: value }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
    unsaved = null
  } catch {
    unsaved = all
  }
}

/** Everything that the app remembers, as a text for finding errors */
export const describeAll = (version: string) => JSON.stringify({ version, ...read() })

export const readsAloud = () => load('readsAloud') ?? true
export const setReadsAloud = (on: boolean) => save('readsAloud', on)

export const myCenters = () => load('centers') ?? CENTERS
/** The sides of an unfinished cube were shown for the old colors, so a change deletes it. */
export function chooseCenters(centers: readonly Color[]) {
  if (load('draft') && centers.join() !== myCenters().join()) {
    save('draft', null)
  }
  save('centers', centers)
}

export const starsWon = () => load('stars') ?? []
/** The stations whose exercise was won without a tip */
export const smilesWon = () => load('smiles') ?? []
export function clearStars() {
  save('stars', [])
  save('smiles', [])
}
const addTo = (name: 'stars' | 'smiles', number: number) => save(name, [...new Set([...(load(name) ?? []), number])])
export const winStar = (number: number) => addTo('stars', number)
export const winSmile = (number: number) => addTo('smiles', number)

/** Where the user stopped in a station: on a page or in the exercise. Only the station opened last has a place. */
export function placeIn(station: number): Place {
  const place = load('place')
  return place?.station === station ? place : {}
}
export const keepPage = (station: number, page: number) => save('place', { station, page })
export const keepExercise = (station: number, exercise: Exercise) => save('place', { station, exercise })
export const forgetPlace = () => save('place', null)
