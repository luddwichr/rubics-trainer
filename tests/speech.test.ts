import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { describe, it } from 'node:test'
import { CLIPS } from '../src/app/clips.ts'
import { CLIPS as EXPECTED, unknownRetakes } from '../scripts/tts/spoken.ts'

describe('recordings', () => {
  it('every text of the mouse and the raven has an up-to-date recording: run "npm run tts" if not', () => {
    assert.deepEqual(CLIPS, EXPECTED)
  })

  it('the audio folder holds exactly these recordings', () => {
    const files = readdirSync(new URL('../public/audio', import.meta.url))
    assert.deepEqual(files.toSorted(), Object.values(EXPECTED).toSorted())
  })

  it('retakes only name texts that exist', () => {
    assert.deepEqual(unknownRetakes, [])
  })
})
