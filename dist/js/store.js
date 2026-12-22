// Remembers settings, stars and unfinished cubes in the browser.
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
export const clearStars = () => save('stars', [])
export function winStar(number) {
  if (!starsWon().includes(number)) {
    save('stars', [...starsWon(), number])
  }
}
