import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PICTURE_SIZE, guessColor, measureStickers, readColors, straighten } from '../dist/js/scan-colors.js'
import { scrambled, seededRandom } from './helpers.js'

const STICKER = {
  y: [240, 215, 40],
  w: [235, 235, 230],
  g: [30, 160, 75],
  o: [250, 125, 35],
  b: [25, 80, 190],
  r: [190, 30, 45],
}
const random = seededRandom(1)

/** Photographs a cube: each side in its own light, with some noise on every sticker. */
function photograph(state, { warmth = 0, noise = 14 }) {
  const brightness = Array.from({ length: 6 }, () => 0.65 + random() * 0.35)
  return state.map((c, i) => {
    const light = brightness[Math.floor(i / 9)]
    const tint = [1 + warmth, 1, 1 - warmth]
    return STICKER[c].map((v, k) => Math.max(0, Math.min(255, v * light * tint[k] + (random() - 0.5) * noise)))
  })
}

describe('measuring the stickers in a picture', () => {
  const COLORS = Array.from({ length: 9 }, (_, i) => [i * 20, 250 - i * 20, 100 + i])
  const CELL = PICTURE_SIZE / 3

  /**
   * The pixels of a side.
   * colorAt: another color for some places inside a sticker, or nothing
   */
  function picture(colorAt = () => null) {
    return Array.from({ length: PICTURE_SIZE ** 2 }, (_, pixel) => {
      const [x, y] = [pixel % PICTURE_SIZE, Math.floor(pixel / PICTURE_SIZE)]
      const sticker = Math.floor(y / CELL) * 3 + Math.floor(x / CELL)
      return [...(colorAt(x % CELL, y % CELL) ?? COLORS[sticker]), 255]
    }).flat()
  }

  it('gives each sticker its own color, row by row', () => {
    assert.deepEqual(measureStickers(picture()), COLORS)
  })

  it('ignores the lines between the stickers', () => {
    const isLine = (v) => v < CELL / 6 || v >= (CELL * 5) / 6
    assert.deepEqual(measureStickers(picture((x, y) => (isLine(x) || isLine(y) ? [0, 0, 0] : null))), COLORS)
  })

  it('ignores a small reflection on a sticker', () => {
    const isShiny = (v) => Math.abs(v - CELL / 2) < CELL / 10
    assert.deepEqual(measureStickers(picture((x, y) => (isShiny(x) && isShiny(y) ? [255, 255, 255] : null))), COLORS)
  })
})

describe('reading colors', () => {
  for (const [name, light] of Object.entries({
    daylight: {},
    'warm lamp': { warmth: 0.18 },
    'cold light': { warmth: -0.12 },
  })) {
    it(`reads mixed cubes in ${name}`, () => {
      for (let i = 0; i < 40; i++) {
        const state = scrambled(i)
        assert.deepEqual(readColors(photograph(state, light)), state)
      }
    })
  }

  it('ignores a logo on the white middle', () => {
    const state = scrambled(1)
    const samples = photograph(state, {})
    samples[3 * 9 + 4] = [90, 60, 140]
    assert.deepEqual(readColors(samples), state)
  })

  it('guesses single colors', () => {
    for (const [color, rgb] of Object.entries(STICKER)) {
      assert.equal(guessColor(rgb), color)
    }
  })
})

describe('straighten', () => {
  const tilt = (state, face) => {
    const side = state.slice(face * 9, face * 9 + 9)
    return state.toSpliced(face * 9, 9, ...[6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => side[i]))
  }

  it('corrects sides that were held at an angle', () => {
    for (let i = 0; i < 20; i++) {
      const state = scrambled(i)
      assert.deepEqual(straighten(tilt(tilt(state, 0), 3)), state)
    }
  })
})
