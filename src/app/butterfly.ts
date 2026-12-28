// The butterfly behind the cube: it flies from place to place, and rests a moment at each.

import { flightPath, nextSpot } from './flight.ts'
import type { Spot } from './flight.ts'
import { calm } from './ui.ts'

const HOME = { x: 0.92, y: 0.25 } // where it starts, and where it sits when there should be less movement

const shift = ({ x, y }: Spot) => `translate(${x * 100}%, ${y * 100}%)`

export function addButterfly(path: HTMLElement) {
  const butterfly = path.firstElementChild!
  let spot: Spot = HOME
  let flight: Animation | undefined
  let resting: ReturnType<typeof setTimeout> | undefined

  const takeOff = () => {
    const to = nextSpot(spot)
    const { clientWidth: width, clientHeight: height } = path
    const length = Math.hypot((to.x - spot.x) * width, (to.y - spot.y) * height)
    const speed = 0.25 * Math.min(width, height) // pixels per second
    butterfly.classList.add('flying')
    butterfly.classList.toggle('left', to.x < spot.x)
    const frames = flightPath(spot, to).map((point) => ({ transform: shift(point) }))
    spot = to
    path.style.transform = shift(spot)
    // A hidden stage has no size, and then there is no speed either
    flight = path.animate(frames, { duration: Math.max(1500, (length / speed) * 1000 || 0), easing: 'ease-in-out' })
    flight.onfinish = land
  }
  const land = () => {
    butterfly.classList.remove('flying')
    resting = setTimeout(takeOff, 1000 + Math.random() * 1500)
  }
  const start = () => {
    flight?.cancel()
    clearTimeout(resting)
    spot = HOME
    path.style.transform = shift(spot)
    butterfly.classList.remove('flying')
    if (!calm.matches) {
      land()
    }
  }
  calm.addEventListener('change', start)
  start()
}
