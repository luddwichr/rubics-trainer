import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ALL_CENTERS,
  CORNERS,
  D,
  EDGES,
  F,
  R,
  SOLVED,
  STICKERS,
  apply,
  center,
  colorsOf,
  findPiece,
  homeColor,
  isSolved,
  sameColors,
  slotDone,
} from '../src/app/cube.ts'
import type { Slot, State } from '../src/app/cube.ts'
import { FIRST_MEETING, LESSONS, SHORTCUT, helpPage, textFor, trickPages } from '../src/app/lessons.ts'
import { STAGE_COUNT, stagesDone } from '../src/app/solver.ts'
import { COLOR_NAMES, STEP_TEXTS } from '../src/app/texts.ts'
import { CLIPS } from '../scripts/tts/spoken.ts'
import { seededExercise } from '../test-data/cubes.ts'

const pages = [FIRST_MEETING, ...LESSONS, SHORTCUT].flatMap((lesson) => lesson.pages)

describe('lessons', () => {
  it('there is one lesson per stage of the solver', () => {
    assert.equal(LESSONS.length, STAGE_COUNT)
  })

  it('every glowing piece can be seen on its cube', () => {
    for (const { cube, piece, text } of pages) {
      if (piece) {
        assert.ok(findPiece(cube, piece).length, text)
      }
    }
  })

  it('a piece that glows on the sheet is on a side that the picture shows', () => {
    for (const { title, pages: lessonPages, sheetPage } of LESSONS) {
      const { cube, piece } = lessonPages[sheetPage]!
      if (piece) {
        const isVisible = findPiece(cube, piece).some((i) => Math.max(...STICKERS[i]!.n) > 0)
        assert.ok(isVisible, title)
      }
    }
  })

  it('the sheet has an example for every lesson: one per trick, or one of its own', () => {
    assert.deepEqual(
      LESSONS.map((lesson) =>
        lesson.example
          ? 'own'
          : trickPages(lesson)
              .map(({ trick }) => trick)
              .join(),
      ),
      ['own', 'own', 'lift', 'changeRight,changeLeft', 'door', 'carousel', 'swap', 'lift'],
    )
  })

  it('the example for the flower brings the glowing leaf to the top', () => {
    const { cube, piece, moves } = LESSONS[0]!.example!
    const after = apply(cube, moves!)
    const [top] = findPiece(after, piece!)
    assert.ok(top! < 9 && after[top!] === 'w')
  })

  it('the example for the white cross brings the glowing leaf home', () => {
    const { cube, piece, moves } = LESSONS[1]!.example!
    const after = apply(cube, moves!)
    assert.ok(slotDone(after, findPiece(after, piece!)))
  })

  it('every help on the sheet has an example with moves', () => {
    for (const lesson of LESSONS.filter(({ help }) => help)) {
      assert.ok(helpPage(lesson).moves!.length, lesson.title)
    }
  })

  it('sentences stay short enough for first readers', () => {
    const spoken = Object.keys(CLIPS)
    const onlyRead = [...LESSONS.flatMap(({ summary, help }) => [...summary, help ?? []].flat()), SHORTCUT.summary]
    for (const text of [...spoken, ...onlyRead]) {
      for (const sentence of text.split(/(?<=[.!?:])\s/)) {
        assert.ok(sentence.split(' ').length <= 13, sentence)
      }
    }
  })

  const sideColors = (text: string) => text.match(/\b(orange|rot|blau)/gi) ?? []

  it('the pages about the right side name its color on every cube, and no other side color', () => {
    const naming = pages.filter(({ text }) => sideColors(text).length)
    assert.equal(naming.length, 3)
    for (const page of naming) {
      for (const centers of ALL_CENTERS) {
        const text = textFor(page, centers)
        const right = COLOR_NAMES[centers[R]!].toLowerCase()
        assert.deepEqual([...new Set(sideColors(text).map((name) => name.toLowerCase()))], [right], text)
      }
    }
  })

  it('goals, summaries, help and tips name no color that differs between cubes', () => {
    const texts = [
      ...LESSONS.flatMap(({ goal, short, summary, help }) => [goal, short, ...summary, help ?? '']),
      SHORTCUT.summary,
      ...Object.values(STEP_TEXTS),
    ]
    for (const text of texts) {
      assert.deepEqual(sideColors(text), [], text)
    }
  })

  it('the page about the plan shows two finished floors below a grey roof', () => {
    const { cube } = FIRST_MEETING.pages.find(({ text }) => text.includes('von unten nach oben'))!
    for (const slot of [...EDGES, ...CORNERS]) {
      const home = colorsOf(SOLVED, slot)
      assert.deepEqual(colorsOf(cube, slot), home.includes('y') ? slot.map(() => 'x') : home)
    }
  })

  it('the headstand lesson starts with seven stages done and ends with a solved cube', () => {
    const headstand = LESSONS[7]!.pages
    const last = headstand.at(-1)!
    assert.equal(stagesDone(headstand[0]!.cube), 7)
    assert.ok(isSolved(apply(last.cube, last.moves!)))
  })

  it('the turns about the flower bring the glowing leaf to the top', () => {
    for (const { cube, piece, moves, text } of LESSONS[0]!.pages.filter((page) => page.moves)) {
      const [top] = findPiece(apply(cube, moves!), piece!)
      assert.ok(top! < 9 && apply(cube, moves!)[top!] === 'w', text)
    }
  })

  it('the page about the goal of the cross shows the glowing leaf below its middle', () => {
    const { cube, piece } = LESSONS[1]!.pages[1]!
    assert.deepEqual(findPiece(cube, piece!), EDGES[5])
    assert.ok(slotDone(cube, EDGES[5]!))
  })

  it('the page about the next side of the cross needs a turn of the top to bring the glowing leaf home', () => {
    const { cube, piece, moves } = LESSONS[1]!.pages.at(-1)!
    const isHome = (state: State) => slotDone(state, findPiece(state, piece!))
    assert.ok(isHome(apply(cube, moves!)))
    assert.ok(
      !isHome(
        apply(
          cube,
          moves!.filter((move) => move !== 'U'),
        ),
      ),
    )
  })

  it('the page about swapped colors shows the corner above its place, each color on the side of the other', () => {
    const { cube, piece } = LESSONS[2]!.pages[3]!
    const [top, right, front] = CORNERS[0]!
    assert.deepEqual(findPiece(cube, piece!), CORNERS[0])
    assert.equal(cube[top], 'w')
    assert.equal(cube[right], homeColor(cube, front))
    assert.equal(cube[front], homeColor(cube, right))
  })

  it('the lift and the change bring the glowing piece home', () => {
    for (const { pages: lessonPages } of [LESSONS[2]!, LESSONS[3]!]) {
      // The last page is about a piece that has to come out first.
      for (const { cube, piece, moves, text } of lessonPages.slice(0, -1).filter((page) => page.trick)) {
        const state = apply(cube, moves!)
        assert.ok(slotDone(state, findPiece(state, piece!)), text)
      }
    }
  })

  it('the page about the lift on the left brings the glowing corner home at the front left', () => {
    const { cube, piece, moves } = LESSONS[3]!.pages[1]!
    const after = apply(cube, moves!)
    assert.deepEqual(findPiece(after, piece!), CORNERS[5])
    assert.ok(slotDone(after, CORNERS[5]!))
  })

  it('the pages about the change start with green in front', () => {
    for (const { cube, text } of LESSONS[3]!.pages) {
      assert.equal(center(cube, F), 'g', text)
    }
  })

  it('the pages about the shortcut start with white or yellow in front and turn it to the bottom', () => {
    const tricks = SHORTCUT.pages.filter(({ trick }) => trick)
    assert.equal(tricks.length, 2)
    for (const { cube, piece, moves, text } of tricks) {
      const down = center(cube, D)
      const sticker = findPiece(cube, piece!).find((i) => cube[i] === down)
      assert.equal(STICKERS[sticker!]!.face, F, text)
      assert.equal(apply(cube, moves!)[CORNERS[4]![0]], down, text)
    }
  })

  it('the page about a stuck edge shows it at the front right, and on top after the trick', () => {
    const { cube, piece, moves } = LESSONS[3]!.pages.at(-1)!
    assert.deepEqual(findPiece(cube, piece!), EDGES[8])
    const topEdges: readonly Slot[] = EDGES.slice(0, 4)
    assert.ok(topEdges.includes(findPiece(apply(cube, moves!), piece!)))
  })

  const lastPage = (index: number) => LESSONS[index]!.pages.at(-1)!
  const [CROSS, CAROUSEL, SWAP] = [lastPage(4), lastPage(5), lastPage(6)]
  const yellowOnTop = (state: State) => [1, 3, 4, 5, 7].filter((i) => state[i] === 'y')
  const doneTopEdges = (state: State) => EDGES.slice(0, 4).map((slot) => slotDone(state, slot))
  const isAtHome = (state: State, slot: Slot) => {
    const sides = slot.map((i) => homeColor(state, i))
    return sameColors(colorsOf(state, slot), sides)
  }
  const cornersAtHome = (state: State) => CORNERS.slice(0, 4).filter((slot) => isAtHome(state, slot)).length

  it('the pages about the bar and the hook end with the yellow cross', () => {
    const shown = LESSONS[4]!.pages.slice(1, -1).filter(({ trick }) => trick)
    assert.equal(shown.length, 2)
    for (const { cube, moves, text } of shown) {
      assert.equal(yellowOnTop(cube).length, 3, text)
      assert.equal(yellowOnTop(apply(cube, moves!)).length, 5, text)
    }
  })

  it('the page about holding the cube brings the two fitting edges to the back and to the right', () => {
    const { cube, moves } = LESSONS[5]!.pages[2]!
    assert.deepEqual(doneTopEdges(apply(cube, moves!)), [true, false, false, true])
    assert.notDeepEqual(doneTopEdges(cube), [true, false, false, true])
  })

  it('the rides in the headstand turn yellow to the bottom', () => {
    const rides = LESSONS[7]!.pages.filter(({ trick }) => trick)
    assert.equal(rides.length, 2)
    for (const { cube, moves, text } of rides) {
      const [bottom] = CORNERS[4]!
      assert.notEqual(cube[bottom], 'y', text)
      assert.equal(apply(cube, moves!)[bottom], 'y', text)
    }
  })

  it('the page about the yellow dot shows only the dot, and a hook after the trick', () => {
    assert.deepEqual(yellowOnTop(CROSS.cube), [4])
    assert.equal(yellowOnTop(apply(CROSS.cube, CROSS.moves!)).length, 3)
  })

  it('the page about turning on shows fewer than two fitting edges, and two after the turn', () => {
    const { cube, moves } = LESSONS[5]!.pages[1]!
    assert.ok(doneTopEdges(cube).filter(Boolean).length < 2)
    assert.equal(doneTopEdges(apply(cube, moves!)).filter(Boolean).length, 2)
  })

  it('the page about two opposite edges shows them, and two neighbors after the trick', () => {
    const [right, front, left, back] = doneTopEdges(CAROUSEL.cube)
    assert.deepEqual([right, front], [left, back])
    assert.notEqual(right, front)
    const after = doneTopEdges(apply(CAROUSEL.cube, CAROUSEL.moves!))
    assert.equal(after.filter(Boolean).length, 2)
    assert.notEqual(after[0], after[2])
  })

  it('the page about no fitting corner shows none, and one after the trick', () => {
    assert.equal(cornersAtHome(SWAP.cube), 0)
    assert.equal(cornersAtHome(apply(SWAP.cube, SWAP.moves!)), 1)
  })

  it('an exercise starts right before its stage', () => {
    for (let stage = 0; stage < 8; stage++) {
      assert.equal(stagesDone(seededExercise(stage)), stage)
    }
  })
})
