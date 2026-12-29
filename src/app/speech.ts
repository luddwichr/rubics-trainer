// Reads the words of the mouse and the raven aloud, for users who are still learning to read.
// Every text has a recording.

import { CLIPS } from './clips.ts'
import { readsAloud } from './store.ts'

const urlOf = (text: string) => new URL(`audio/${CLIPS[text]}`, document.baseURI).href
// Not every browser allows it, for example in a private window.
// Then the recordings come from the network.
const openStore = async () => caches.open('wuerfelmaus-audio').catch(() => null)

/** The loudspeaker lags behind, so the last word needs a moment before the sound pauses. */
const REST_DELAY = 1000

let context: AudioContext | null = null
let restTimer: ReturnType<typeof setTimeout> | undefined
/** From the start of the loading until the end of the last recording */
let isReading = false
let sources: AudioBufferSourceNode[] = []
let turn = 0
let shown: string[] = [] // the texts of the mouse that are on the page
/** What to read as soon as the browser allows sound */
let waiting: { texts: string[]; onEnd: (() => void) | undefined } | null = null

async function load(audio: AudioContext, url: string) {
  const store = 'caches' in window ? await openStore() : null
  const res = (await store?.match(url)) ?? (await fetch(url))
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`)
  }
  return audio.decodeAudioData(await res.arrayBuffer())
}

/** Pauses the sound when nothing is being read, because it uses battery even in silence. */
function restSoon() {
  clearTimeout(restTimer)
  restTimer = setTimeout(() => {
    if (!isReading) {
      context?.suspend()
    }
  }, REST_DELAY)
}

/** Pauses the reading while the app is hidden, and goes on where it stopped. */
function followVisibility() {
  if (document.hidden) {
    context?.suspend()
  } else if (isReading) {
    context?.resume()
  }
}

/** Browsers only allow this after a tap or a key. */
function allowSound() {
  if (!context) {
    context = new AudioContext()
    document.addEventListener('visibilitychange', followVisibility)
    // Otherwise an iPhone in silent mode plays nothing.
    if (navigator.audioSession) {
      navigator.audioSession.type = 'playback'
    }
  }
  // A text can also appear while the app is hidden, for example about a new version.
  if (!document.hidden) {
    context.resume()
  }
  restSoon()
  return context
}

/**
 * Reads the texts one after the other.
 * Calls onEnd after the last one, but not when something else stops the reading.
 */
export async function speak(texts: string[], onEnd?: () => void) {
  stop()
  const mine = turn
  isReading = true
  // Right after the tap, so it must not wait for the recordings.
  const audio = allowSound()
  try {
    const clips = await Promise.all(texts.map((text) => load(audio, urlOf(text))))
    if (mine !== turn) {
      return
    }
    let start = audio.currentTime
    sources = clips.map((buffer) => {
      const source = new AudioBufferSourceNode(audio, { buffer })
      source.connect(audio.destination)
      source.start(start)
      start += buffer.duration
      return source
    })
    // A stopped recording reports its end as well.
    sources.at(-1)?.addEventListener('ended', () => {
      if (mine === turn) {
        endReading()
        onEnd?.()
      }
    })
  } catch {
    // Offline, and this recording was not stored yet.
    // The text can still be read.
    if (mine === turn) {
      endReading()
    }
  }
}

function endReading() {
  isReading = false
  restSoon()
}

function stop() {
  turn++
  endReading()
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
export function readOut(texts: string[], onEnd?: () => void) {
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

/** Counts the texts as read, so that they come back to the page in silence. */
export function skipReading(texts: string[]) {
  shown = texts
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
        await store?.delete(request)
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
