// Keeps the camera of the device running while the user takes photos of a cube.

import { PICTURE_SIZE, measureStickers } from './scan-colors.ts'
import { el } from './ui.ts'

/** After this many starts in a row without a photo, the camera counts as broken. */
const MOST_STARTS = 3
/** How long the picture of an allowed camera may take, in milliseconds */
const LONGEST_START = 5000

interface Listeners {
  /** The first picture is there. */
  onReady: () => void
  /** The user does not allow a camera, or it does not work. */
  onBroken: () => void
}

export class LiveCamera {
  video = el('video', { playsinline: true, autoplay: true })
  context = el('canvas', { width: PICTURE_SIZE, height: PICTURE_SIZE }).getContext('2d', { willReadFrequently: true })!
  listeners: Listeners
  stream: MediaStream | null = null
  starts = 0
  isStarting = false
  isReady = false
  isStopped = false

  constructor(listeners: Listeners) {
    this.listeners = listeners
    this.video.muted = true
    document.addEventListener('visibilitychange', this.followVisibility)
    this.keepRunning()
  }

  stop() {
    this.isStopped = true
    document.removeEventListener('visibilitychange', this.followVisibility)
    this.turnOff()
  }

  turnOff() {
    this.stream?.getTracks().forEach((track) => track.stop())
    // Otherwise a video that is just starting would wait for a picture until LONGEST_START is over.
    this.video.pause()
  }

  /** A camera that has stopped leaves its last picture on the page, which must not count as a photo. */
  get isLive() {
    const { stream, video } = this
    return Boolean(stream?.active) && !stream?.getVideoTracks()[0]?.muted && !video.paused
  }

  /** Measures the nine stickers inside the grid. Returns null without a live picture. */
  measure(grid: HTMLElement) {
    const { clientWidth, clientHeight, videoWidth, videoHeight } = this.video
    if (!this.isLive || !videoWidth || !clientWidth) {
      return null
    }
    // The video covers its box, so some of it is cut off.
    const zoom = Math.max(clientWidth / videoWidth, clientHeight / videoHeight)
    const size = grid.offsetWidth / zoom
    const [left, top] = [(videoWidth - size) / 2, (videoHeight - size) / 2]
    this.context.drawImage(this.video, left, top, size, size, 0, 0, PICTURE_SIZE, PICTURE_SIZE)
    return measureStickers(this.context.getImageData(0, 0, PICTURE_SIZE, PICTURE_SIZE).data)
  }

  /** After a photo, the camera has proved that it works. */
  forgetStarts() {
    this.starts = 0
  }

  /** The camera uses a lot of battery, so it is off while the app is hidden. */
  followVisibility = () => {
    if (document.hidden) {
      this.turnOff()
    } else {
      this.forgetStarts()
      this.keepRunning()
    }
  }

  /** Starts the camera, also again after it or its video has stopped, for example because the phone was locked. */
  keepRunning = async () => {
    if (this.isStopped || document.hidden || this.isStarting || this.isLive) {
      return
    }
    this.isStarting = true
    this.starts++
    const works = this.starts <= MOST_STARTS && (await this.start())
    this.isStarting = false
    if (this.isStopped || (!works && document.hidden)) {
      return
    }
    if (!works) {
      this.listeners.onBroken()
    } else if (!this.stream?.active || this.video.paused) {
      this.keepRunning()
    } else if (!this.isReady) {
      this.isReady = true
      this.listeners.onReady()
    }
  }

  /** Resolves to whether the user allows a camera and it works. */
  async start() {
    try {
      if (!this.stream?.active) {
        await this.connect()
      }
      if (this.stream?.active) {
        await this.playVideo()
      }
      return true
    } catch {
      return false
    }
  }

  async connect() {
    const wanted = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    this.stream = await navigator.mediaDevices.getUserMedia({ video: wanted, audio: false })
    if (this.isStopped || document.hidden) {
      // The user has left the view or the app while the browser asked for the camera.
      this.turnOff()
      return
    }
    this.stream.getVideoTracks()[0]!.addEventListener('ended', this.keepRunning)
    this.video.srcObject = this.stream
  }

  async playVideo() {
    const tooLong = new Promise((_, reject) => setTimeout(reject, LONGEST_START, new Error('No picture')))
    try {
      await Promise.race([this.video.play(), tooLong])
    } catch (error) {
      // The system can pause the video or take the camera away while it starts.
      const isAborted = error instanceof DOMException && error.name === 'AbortError'
      if (!isAborted && this.stream?.active) {
        throw error
      }
    }
  }
}
