import type { Page } from '@playwright/test'
import { CLIPS } from '../../src/app/clips'

interface SoundWindow {
  played: number
  playing: AudioBufferSourceNode | null
}

/** Nobody hears the recordings in a test, so this watches the audio of the browser. */
export class Sound {
  readonly page: Page

  constructor(page: Page) {
    this.page = page
  }

  /** Call it before the first page opens. */
  async watch() {
    await this.page.addInitScript(() => {
      const watched = window as unknown as SoundWindow
      Object.assign(watched, { played: 0, playing: null })
      const original = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        watched.played++
        watched.playing = this
        original.apply(this, args)
      }
    })
  }

  /** How many recordings have started to play */
  countPlayed = () => this.page.evaluate(() => (window as unknown as SoundWindow).played)

  /** Waits for a recording that plays, and jumps to its end. */
  async skipToEnd() {
    const playing = await this.page.waitForFunction(() => (window as unknown as SoundWindow).playing)
    await playing.evaluate(
      (source) =>
        new Promise((resolve) => {
          ;(window as unknown as SoundWindow).playing = null
          source!.addEventListener('ended', resolve)
          source!.stop()
        }),
    )
  }

  /** The network fails for every recording. Returns how to bring it back. */
  async loseRecordings() {
    const recordings = '**/audio/*.mp3'
    await this.page.route(recordings, (route) => route.abort())
    return () => this.page.unroute(recordings)
  }

  /** Lists the recordings that the page asks for from now on, also those that never get to play. */
  listRequests() {
    const files: string[] = []
    this.page.on('request', (request) => {
      if (request.url().includes('/audio/')) {
        files.push(request.url().split('/').at(-1)!)
      }
    })
    return files
  }
}

/** The file with the recording of the text that starts like this */
export const recordingOf = (start: string) => Object.entries(CLIPS).find(([text]) => text.startsWith(start))![1]
