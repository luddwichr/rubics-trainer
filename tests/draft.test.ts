import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { B, CENTERS, COLORS, D, F, FACES, L, R, U, isMiddle, sideOf } from '../src/app/cube.ts'
import type { Color } from '../src/app/cube.ts'
import { addPhoto, blankDraft, isComplete, isSideComplete, paintSticker } from '../src/app/draft.ts'
import type { Draft } from '../src/app/draft.ts'
import { tiltSide } from '../src/app/scan-colors.ts'
import type { Rgb } from '../src/app/scan-colors.ts'
import { scrambled, seededRandom } from '../test-data/cubes.ts'
import { DARK_ROOM, photograph } from '../test-data/photos.ts'

const STATE = scrambled(1)
const PHOTOS = photograph(STATE, seededRandom(1))
const BLANK = blankDraft(CENTERS)

const addPhotos = (draft: Draft, faces: readonly number[], photos: readonly Rgb[] = PHOTOS) =>
  faces.reduce((now, face) => addPhoto(now, face, sideOf(photos, face)), draft)
const paintAll = (draft: Draft, stickers: readonly number[], color: (sticker: number) => Color) =>
  stickers.reduce((now, i) => paintSticker(now, i, color(i)), draft)
const anotherColor = (color: Color) => COLORS.find((c) => c !== color)!
/** All stickers of a side but the middle */
const fieldsOf = (face: number) => sideOf([...STATE.keys()], face).filter((i) => !isMiddle(i))
const countOf = (draft: Draft, color: Color) => draft.state.filter((c) => c === color).length

describe('photos of a cube', () => {
  it('show their sides right away, and the rest stays open', () => {
    const draft = addPhotos(BLANK, [F, R])
    for (const face of FACES) {
      const isShown = face === F || face === R
      assert.equal(isSideComplete(draft, face), isShown)
      assert.deepEqual(sideOf(draft.state, face), sideOf(isShown ? STATE : BLANK.state, face))
    }
    assert.equal(isComplete(draft), false)
  })

  it('make the whole cube in any order', () => {
    const draft = addPhotos(BLANK, [D, L, U, F, B, R])
    assert.deepEqual(draft.state, STATE)
    assert.ok(isComplete(draft))
  })

  it('never give a color more than nine fields', () => {
    const red = photograph(
      STATE.map(() => 'r'),
      seededRandom(1),
    )
    let draft = BLANK
    for (const face of FACES) {
      draft = addPhoto(draft, face, sideOf(red, face))
      for (const color of COLORS) {
        assert.ok(countOf(draft, color) <= 9, color)
      }
    }
  })

  it('are compared again with every new one, which corrects the sides before', () => {
    const photos = photograph(STATE, seededRandom(1), DARK_ROOM)
    const first = addPhotos(BLANK, [F, R, B], photos)
    assert.notDeepEqual(sideOf(first.state, F), sideOf(STATE, F), 'too dark to tell from three photos')
    assert.deepEqual(addPhotos(first, [L, U, D], photos).state, STATE)
  })
})

describe('painting', () => {
  it('changes only the painted field', () => {
    const before = addPhotos(BLANK, [F, R])
    const draft = paintSticker(before, 0, 'r')
    assert.deepEqual(draft.state, before.state.with(0, 'r'))
    assert.deepEqual(draft.photos, before.photos)
    assert.deepEqual(paintSticker(draft, 0, 'g').painted, [0], 'the same field again')
  })

  it('after a photo stays, whatever later photos show', () => {
    const wrong = anotherColor(STATE[18]!)
    const draft = addPhotos(paintSticker(addPhotos(BLANK, [F]), 18, wrong), [R, B, L, U, D])
    assert.equal(draft.state[18], wrong)
    assert.deepEqual(draft.painted, [18])
  })

  it('corrects a sticker that the photo shows in a wrong color, and the later photos fit to it', () => {
    const photos = PHOTOS.with(18, PHOTOS[STATE.indexOf(anotherColor(STATE[18]!))]!)
    const draft = addPhotos(paintSticker(addPhotos(BLANK, [F], photos), 18, STATE[18]!), [R, B, L, U, D], photos)
    assert.deepEqual(draft.state, STATE)
  })

  it('before a photo does not count, because the photo replaces the whole side', () => {
    const painted = paintAll(BLANK, [18, 19, 9], (i) => anotherColor(STATE[i]!))
    const draft = addPhotos(painted, [F])
    assert.deepEqual(sideOf(draft.state, F), sideOf(STATE, F))
    assert.deepEqual(draft.painted, [9])
  })

  it('can fill the sides without a photo', () => {
    const draft = addPhotos(
      paintAll(BLANK, fieldsOf(D), (i) => STATE[i]!),
      [F, R, B, L, U],
    )
    assert.deepEqual(draft.state, STATE)
  })

  it('a color too often leaves none of it for the photos', () => {
    const side = [...fieldsOf(U), ...fieldsOf(D)]
    const painted = paintAll(BLANK, side, () => 'r')
    assert.equal(countOf(painted, 'r'), 17)
    const draft = addPhotos(painted, [F, R, B, L])
    assert.ok(isComplete(draft))
    assert.equal(countOf(draft, 'r'), 17)
  })
})

describe('sides that were held at an angle', () => {
  const tilted = FACES.flatMap((face) => tiltSide(sideOf(PHOTOS, face), face === U ? 1 : 0))
  const seen = FACES.flatMap((face) => tiltSide(sideOf(STATE, face), face === U ? 1 : 0))

  it('are turned as soon as no field is open, and stay right when another side is photographed again', () => {
    const almost = addPhotos(BLANK, [F, R, B, L, U], tilted)
    assert.deepEqual(sideOf(almost.state, U), sideOf(seen, U), 'as it was shown')
    const draft = addPhotos(almost, [D], tilted)
    assert.deepEqual(draft.state, STATE)
    assert.deepEqual(addPhotos(draft, [F], tilted).state, STATE)
  })

  it('are not turned when the user has painted a field of them', () => {
    const almost = addPhotos(BLANK, [F, R, B, L, U], tilted)
    const draft = addPhotos(paintSticker(almost, 0, seen[0]!), [D], tilted)
    assert.deepEqual(sideOf(draft.state, U), sideOf(seen, U))
  })

  it('are turned when only fields of other sides were painted', () => {
    const almost = addPhotos(BLANK, [F, R, B, L, U], tilted)
    assert.deepEqual(addPhotos(paintSticker(almost, 18, STATE[18]!), [D], tilted).state, STATE)
  })
})
