// Reads the words of the mouse and the raven aloud, for users who are still learning to read.
// Every text has a recording.

import { CLIPS } from './clips.js'
import { readsAloud } from './store.js'

const urlOf = (text) => new URL(`audio/${CLIPS[text]}`, document.baseURI).href
// Not every browser allows it, for example in a private window.
// Then the recordings come from the network.
const openStore = async () => caches.open('wuerfelmaus-audio').catch(() => null)

let context = null
let sources = []
let turn = 0
let shown = [] // the texts of the mouse that are on the page
let waiting = null // what to read as soon as the browser allows sound

async function load(url) {
  const store = 'caches' in window ? await openStore() : null
  const res = (await store?.match(url)) ?? (await fetch(url))
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`)
  }
  return context.decodeAudioData(await res.arrayBuffer())
}

/** Browsers only allow this after a tap or a key. */
function allowSound() {
  if (!context) {
    context = new AudioContext()
    // Otherwise an iPhone in silent mode plays nothing.
    if (navigator.audioSession) {
      navigator.audioSession.type = 'playback'
    }
  }
  context.resume()
}

/**
 * Reads the texts one after the other.
 * Calls onEnd after the last one, but not when something else stops the reading.
 */
export async function speak(texts, onEnd) {
  stop()
  const mine = turn
  // Right after the tap, so it must not wait for the recordings.
  allowSound()
  try {
    const clips = await Promise.all(texts.map((text) => load(urlOf(text))))
    if (mine !== turn) {
      return
    }
    let start = context.currentTime
    sources = clips.map((buffer) => {
      const source = new AudioBufferSourceNode(context, { buffer })
      source.connect(context.destination)
      source.start(start)
      start += buffer.duration
      return source
    })
    // A stopped recording reports its end as well.
    sources.at(-1).addEventListener('ended', () => mine === turn && onEnd?.())
  } catch {
    // Offline, and this recording was not stored yet.
    // The text can still be read.
  }
}

function stop() {
  turn++
  waiting = null
  sources.forEach((source) => source.stop())
  sources = []
}

/** For a new view: stops reading, and reads every text again that comes next. */
export function hush() {
  stop()
  shown = []
}

/**
 * Reads the texts by itself, if the settings allow it.
 * Views draw the same text many times, so only what was not there before is read.
 */
export function readOut(texts, onEnd) {
  if (!readsAloud()) {
    return
  }
  const added = texts.filter((text) => !shown.includes(text))
  shown = texts
  if (!added.length) {
    return
  }
  if (navigator.userActivation.hasBeenActive) {
    speak(added, onEnd)
  } else {
    waiting = { texts: added, onEnd }
  }
}

/**
 * Some browsers only allow sound during the tap itself, which is over when the next view opens.
 * So every tap and key prepares it, and reads what had to wait.
 */
export function readOutAfterTaps() {
  const onInput = () => {
    if (!readsAloud() || !navigator.userActivation.hasBeenActive) {
      return
    }
    if (waiting) {
      speak(waiting.texts, waiting.onEnd)
    } else {
      allowSound()
    }
  }
  for (const type of ['pointerup', 'click', 'keydown']) {
    document.addEventListener(type, onInput, { capture: true })
  }
}

/** Keeps all recordings for offline use, and drops those that are no longer needed. */
export async function storeClips() {
  try {
    const store = await openStore()
    const missing = new Set(Object.keys(CLIPS).map(urlOf))
    for (const request of (await store?.keys()) ?? []) {
      if (!missing.delete(request.url)) {
        await store.delete(request)
      }
    }
    for (const url of missing) {
      await store?.add(url)
    }
  } catch {
    // No network or no space left.
    // The next visit goes on from here.
  }
}
