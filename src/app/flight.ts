// Where the butterfly flies, in fractions of the room it has: 0 0 is the top left of the stage, 1 1 the bottom right.

export interface Spot {
  x: number
  y: number
}
type Range = readonly [min: number, max: number]

// At the sides and above, where the cube does not hide it.
// The picnic is at the bottom right.
const AREAS: { x: Range; y: Range }[] = [
  { x: [0, 0.2], y: [0, 0.65] },
  { x: [0.8, 1], y: [0, 0.55] },
  { x: [0.4, 0.6], y: [0, 0.12] },
]
// The left and the right area are so far apart that one of them is always this far away
const FAR = 0.2
const STEPS = 16

const gap = (value: number, [min, max]: Range) => Math.max(min - value, 0, value - max)

/** A place for the butterfly to fly to, a good way from where it is */
export function nextSpot(from: Spot, random = Math.random): Spot {
  const far = AREAS.filter((area) => Math.hypot(gap(from.x, area.x), gap(from.y, area.y)) >= FAR)
  const area = far[Math.floor(random() * far.length)]!
  const within = ([min, max]: Range) => min + random() * (max - min)
  return { x: within(area.x), y: within(area.y) }
}

/** The points of a curved, fluttering way from one place to another */
export function flightPath(from: Spot, to: Spot, random = Math.random): Spot[] {
  const bend = (random() - 0.5) * 0.6
  const control = {
    x: (from.x + to.x) / 2 - (to.y - from.y) * bend,
    y: (from.y + to.y) / 2 + (to.x - from.x) * bend,
  }
  const inside = (value: number) => Math.min(1, Math.max(0, value))
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS
    const curve = (axis: keyof Spot) => (1 - t) ** 2 * from[axis] + 2 * (1 - t) * t * control[axis] + t ** 2 * to[axis]
    const flutter = i === 0 || i === STEPS ? 0 : (i % 2 ? 1 : -1) * 0.025
    return { x: inside(curve('x')), y: inside(curve('y') + flutter) }
  })
}
