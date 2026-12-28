/** A random entry of the list, but not the one of last time. */
export function pickOther(list, last, random = Math.random) {
  const others = list.filter((entry) => entry !== last)
  return others[Math.floor(random() * others.length)]
}
