// Reads the words of the mouse and the raven aloud, for children who are still learning to read. Every text has a recording.

import { CLIPS } from './clips.js'

const urlOf = (text) => new URL(`audio/${CLIPS[text]}`, document.baseURI).href
// Not every browser allows it, for example in a private window. Then the recordings come from the network.
const openStore = async () => caches.open('wuerfelmaus-audio').catch(() => null)

let context = null
let sources = []
let turn = 0

async function load(url) {
  const store = 'caches' in window ? await openStore() : null
  const res = (await store?.match(url)) ?? (await fetch(url))
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`)
  }
  return context.decodeAudioData(await res.arrayBuffer())
}

/** Reads the texts one after the other. */
export async function speak(texts) {
  hush()
  const mine = turn
  if (!context) {
    context = new AudioContext()
    // Otherwise an iPhone in silent mode plays nothing.
    if (navigator.audioSession) {
      navigator.audioSession.type = 'playback'
    }
  }
  // Browsers only allow this right after the tap, so it must not wait for the recordings.
  context.resume()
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
  } catch {
    // Offline, and this recording was not stored yet. The text can still be read.
  }
}

export function hush() {
  turn++
  sources.forEach((source) => source.stop())
  sources = []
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
    // No network or no space left. The next visit goes on from here.
  }
}
