// The user's real cube while it comes into the app, from photos and painted fields.
// It is always held with yellow on top and green in front, also when the cube on the page is turned.

import { FACES, blankCube, sideOf } from './cube.ts'
import type { Color, State } from './cube.ts'
import { findTilts, readColors, tiltSide } from './scan-colors.ts'
import type { Rgb } from './scan-colors.ts'

export interface Draft {
  state: State
  /** The measured colors of each side, or null without a photo */
  photos: readonly (readonly Rgb[] | null)[]
  /** The stickers painted by hand, unless a later photo shows their side */
  painted: readonly number[]
}

export const blankDraft = (centers: readonly Color[]): Draft => ({
  state: blankCube(centers),
  photos: FACES.map(() => null),
  painted: [],
})

export const isComplete = ({ state }: Draft) => !state.includes('x')
export const isSideComplete = ({ state }: Draft, face: number) => !sideOf(state, face).includes('x')

const faceOf = (sticker: number) => Math.floor(sticker / 9)

export const paintSticker = (draft: Draft, sticker: number, color: Color): Draft => ({
  ...draft,
  state: draft.state.with(sticker, color),
  painted: [...new Set([...draft.painted, sticker])],
})

/** Turns the photos along, so that a later comparison finds every sticker in its place. */
function straighten({ state, photos, painted }: Draft): Draft {
  // The user has seen a side with painted fields just as it is shown.
  const tilts = findTilts(state, (face) => !painted.some((i) => faceOf(i) === face))
  return {
    state: tilts.flatMap((turns, face) => tiltSide(sideOf(state, face), turns)),
    photos: photos.map((photo, face) => photo && tiltSide(photo, tilts[face]!)),
    painted,
  }
}

/** Replaces a whole side, and compares the colors of all photos again. */
export function addPhoto(draft: Draft, face: number, photo: readonly Rgb[]): Draft {
  const photos = draft.photos.with(face, photo)
  const painted = draft.painted.filter((i) => faceOf(i) !== face)
  const known = draft.state.map((color, i) => (i % 9 === 4 || painted.includes(i) ? color : 'x'))
  const samples = photos.flatMap((one): readonly (Rgb | null)[] => one ?? Array.from({ length: 9 }, () => null))
  return straighten({ state: readColors(samples, known), photos, painted })
}
