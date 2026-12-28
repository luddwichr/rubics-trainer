import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { flightPath, nextSpot } from '../src/app/flight.ts'
import type { Spot } from '../src/app/flight.ts'
import { seededRandom } from '../test-data/cubes.ts'

const assertInScene = ({ x, y }: Spot) => assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `${x} ${y}`)

describe('the flight of the butterfly', () => {
  it('goes to places inside the scene, each a real distance from the last one', () => {
    const random = seededRandom(1)
    let spot = { x: 0.5, y: 0.5 }
    for (let i = 0; i < 500; i++) {
      const next = nextSpot(spot, random)
      assertInScene(next)
      assert.ok(Math.hypot(next.x - spot.x, next.y - spot.y) >= 0.2)
      spot = next
    }
  })

  it('finds a far place from anywhere, also with the most extreme random numbers', () => {
    for (let x = 0; x <= 1; x += 0.1) {
      for (let y = 0; y <= 1; y += 0.1) {
        for (const number of [0, 0.999999]) {
          const next = nextSpot({ x, y }, () => number)
          assertInScene(next)
          assert.ok(Math.hypot(next.x - x, next.y - y) >= 0.2)
        }
      }
    }
  })

  it('leads from the one place to the other without leaving the scene', () => {
    const from = { x: 0, y: 0 }
    const to = { x: 1, y: 0 }
    for (const number of [0, 0.5, 0.999999]) {
      const path = flightPath(from, to, () => number)
      assert.deepEqual(path[0], from)
      assert.deepEqual(path.at(-1), to)
      path.forEach(assertInScene)
    }
  })
})
