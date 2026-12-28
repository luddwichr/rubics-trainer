// Remembers settings, stars, unfinished cubes and the place in the lessons in the browser.
// Without storage, for example in a private window, the app still works, but forgets everything on a reload.

const KEY = 'wuerfelmaus'

let unsaved = null // everything, once the browser refuses to store it

function read() {
  if (unsaved) {
    return unsaved
  }
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
}

export const load = (name, fallback) => read()[name] ?? fallback

export function save(name, value) {
  const all = { ...read(), [name]: value }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
    unsaved = null
  } catch {
    unsaved = all
  }
}

export const readsAloud = () => load('readsAloud', true)
export const setReadsAloud = (on) => save('readsAloud', on)

export const starsWon = () => load('stars', [])
/** The stations whose exercise was won without a tip */
export const smilesWon = () => load('smiles', [])
export function clearStars() {
  save('stars', [])
  save('smiles', [])
}
const addTo = (name, number) => save(name, [...new Set([...load(name, []), number])])
export const winStar = (number) => addTo('stars', number)
export const winSmile = (number) => addTo('smiles', number)

/** Where the user stopped in a station: on a page or in the exercise. Only the station opened last has a place. */
export function placeIn(station) {
  const place = load('place')
  return place?.station === station ? place : {}
}
export const keepPage = (station, page) => save('place', { station, page })
export const keepExercise = (station, exercise) => save('place', { station, exercise })
export const forgetPlace = () => save('place', null)
