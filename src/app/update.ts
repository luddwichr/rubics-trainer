// Finds new versions of the app, and starts them when the user agrees.
// src/sw.ts stores a new version and lets it wait.

import type { Leave } from './view.ts'

let registration: ServiceWorkerRegistration | undefined
let onReady: (() => void) | undefined
/** Another tab has started a new version, but this page still runs the old one. */
let isOutdated = false

/** On the first visit, a version also waits for a moment, but there is no older one that it could replace. */
const isReady = () => isOutdated || (!!registration?.active && !!registration.waiting)

/** Waits until the browser has stored all files of the version that it is loading, if there is one. */
async function finishLoading() {
  const worker = registration?.installing
  if (!worker) {
    return
  }
  const { promise, resolve } = Promise.withResolvers<void>()
  worker.addEventListener('statechange', () => resolve(), { once: true })
  await promise
  if (worker.state === 'redundant') {
    throw new Error('The new version could not be stored')
  }
}

async function tellWhenReady() {
  // When it fails, the browser tries again with the next search.
  await finishLoading().catch(() => {})
  if (isReady()) {
    onReady?.()
  }
}

function watchOtherTabs() {
  const { serviceWorker } = navigator
  // On the first visit, the first version takes over a page that had none.
  let hasVersion = !!serviceWorker.controller
  serviceWorker.addEventListener('controllerchange', () => {
    if (hasVersion) {
      isOutdated = true
      onReady?.()
    }
    hasVersion = true
  })
}

/** Stores the app for offline use, and looks for a new version now and whenever the user comes back to the app. */
export async function watchForUpdates() {
  watchOtherTabs()
  // Not every browser allows it, for example in a private window.
  // Then the app only works with a network.
  registration = await navigator.serviceWorker.register('./sw.js').catch(() => undefined)
  if (!registration) {
    return
  }
  registration.addEventListener('updatefound', tellWhenReady)
  // A phone often only brings the app back to the front, without loading the page.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      registration?.update().catch(() => {})
    }
  })
  await tellWhenReady()
}

/** Calls the listener as soon as a new version is ready to start, until the view closes. */
export function whenUpdateReady(listener: () => void): Leave {
  onReady = listener
  if (isReady()) {
    listener()
  }
  return () => (onReady = undefined)
}

/** Asks the server for a new version, and waits until it is ready to start. */
export async function findUpdate(): Promise<'ready' | 'current' | 'failed' | 'impossible'> {
  if (!registration) {
    return 'impossible'
  }
  try {
    await registration.update()
    await finishLoading()
  } catch {
    // Offline, a version from an earlier search can still be ready.
    return isReady() ? 'ready' : 'failed'
  }
  return isReady() ? 'ready' : 'current'
}

/** Switches to the new version, and loads the page again with it. */
export function startUpdate() {
  const waiting = registration?.waiting
  if (!waiting) {
    // Another tab has already switched.
    location.reload()
    return
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- only windows have a target origin
  waiting.postMessage('start')
}
