import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ALL_CENTERS, CENTERS, SOLVED, apply, blankCube, scramble, sideOf, solvedCube } from '../src/app/cube.ts'
import type { Color } from '../src/app/cube.ts'
import { PICTURE_SIZE, guessColor, findTilts, measureStickers, readColors, tiltSide } from '../src/app/scan-colors.ts'
import type { Rgb } from '../src/app/scan-colors.ts'
import { scrambled, seededRandom } from '../test-data/cubes.ts'
import { DARK_ROOM, STICKER_COLORS, photograph } from '../test-data/photos.ts'
import type { Light } from '../test-data/photos.ts'

/** Turns the sides the way that findTilts has found. */
const straighten = (state: readonly Color[]) =>
  findTilts(state).flatMap((turns, face) => tiltSide(sideOf(state, face), turns))

describe('measuring the stickers in a picture', () => {
  const COLORS = Array.from({ length: 9 }, (_, i): Rgb => [i * 20, 250 - i * 20, 100 + i])
  const CELL = PICTURE_SIZE / 3

  /**
   * The pixels of a side.
   * colorAt: another color for some places inside a sticker, or nothing
   */
  function picture(colorAt: (x: number, y: number) => Rgb | null = () => null) {
    return Array.from({ length: PICTURE_SIZE ** 2 }, (_, pixel) => {
      const [x, y] = [pixel % PICTURE_SIZE, Math.floor(pixel / PICTURE_SIZE)]
      const sticker = Math.floor(y / CELL) * 3 + Math.floor(x / CELL)
      return [...(colorAt(x % CELL, y % CELL) ?? COLORS[sticker]!), 255]
    }).flat()
  }

  it('gives each sticker its own color, row by row', () => {
    assert.deepEqual(measureStickers(picture()), COLORS)
  })

  it('ignores the lines between the stickers', () => {
    const isLine = (v: number) => v < CELL / 6 || v >= (CELL * 5) / 6
    assert.deepEqual(measureStickers(picture((x, y) => (isLine(x) || isLine(y) ? [0, 0, 0] : null))), COLORS)
  })

  it('ignores a small reflection on a sticker', () => {
    const isShiny = (v: number) => Math.abs(v - CELL / 2) < CELL / 10
    assert.deepEqual(measureStickers(picture((x, y) => (isShiny(x) && isShiny(y) ? [255, 255, 255] : null))), COLORS)
  })
})

describe('reading colors', () => {
  for (const [name, light] of Object.entries<Light>({
    daylight: {},
    'warm lamp': { warmth: 0.18 },
    'cold light': { warmth: -0.12 },
    'a dark room': DARK_ROOM,
  })) {
    it(`reads mixed cubes in ${name}`, () => {
      const random = seededRandom(1)
      for (let i = 0; i < 40; i++) {
        const state = scrambled(i)
        assert.deepEqual(readColors(photograph(state, random, light), blankCube(CENTERS)), state)
      }
    })
  }

  it('reads mixed cubes with other middles', () => {
    const random = seededRandom(1)
    for (const centers of ALL_CENTERS) {
      const state = apply(solvedCube(centers), scramble(25, random))
      assert.deepEqual(readColors(photograph(state, random), blankCube(centers)), state)
    }
  })

  it('ignores an orange logo on the white middle in cold light', () => {
    const random = seededRandom(1)
    for (let i = 0; i < 40; i++) {
      const state = scrambled(i)
      const samples = photograph(state, random, { warmth: -0.12 })
      samples[3 * 9 + 4] = [240, 120, 30]
      assert.deepEqual(readColors(samples, blankCube(CENTERS)), state)
    }
  })

  it('guesses single colors', () => {
    for (const [color, rgb] of Object.entries(STICKER_COLORS)) {
      assert.equal(guessColor(rgb), color)
    }
  })
})

describe('tiltSide', () => {
  it('turns a side clockwise by quarter turns', () => {
    const side = [...'abcdefghi']
    assert.equal(tiltSide(side, 0).join(''), 'abcdefghi')
    assert.equal(tiltSide(side, 1).join(''), 'gdahebifc')
    assert.equal(tiltSide(side, 2).join(''), 'ihgfedcba')
  })
})

describe('findTilts', () => {
  const tilt = (state: readonly Color[], face: number) =>
    state.toSpliced(face * 9, 9, ...tiltSide(sideOf(state, face), 1))

  it('corrects sides that were held at an angle', () => {
    for (let i = 0; i < 20; i++) {
      const state = scrambled(i)
      assert.deepEqual(straighten(tilt(tilt(state, 0), 3)), state)
    }
  })

  it('turns as few sides as possible when several ways make a real cube', () => {
    const state = apply(SOLVED, 'R U')
    for (let face = 0; face < 6; face++) {
      assert.deepEqual(straighten(tilt(state, face)), state, `side ${face}`)
    }
  })

  it('changes nothing when no side was held at an angle, but a color is wrong', () => {
    // Two edges with one color swapped, so the cube has two pieces that do not exist.
    const misread: Color[] = Object.assign([...SOLVED], { 1: 'w', 28: 'y' })
    assert.deepEqual(straighten(misread), misread)
  })
})
