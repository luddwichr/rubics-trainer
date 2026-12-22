// Remembers stars and unfinished cubes in the browser. Without storage, for example in a private window, the app
// still works, it only forgets.

const KEY = 'wuerfelmaus'

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {}
  } catch {
    return {}
  }
}

export const load = (name, fallback) => read()[name] ?? fallback

export function save(name, value) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [name]: value }))
  } catch {
    // Nothing to do: see above
  }
}

export const starsWon = () => load('stars', [])
export const clearStars = () => save('stars', [])
export function winStar(number) {
  if (!starsWon().includes(number)) {
    save('stars', [...starsWon(), number])
  }
}
