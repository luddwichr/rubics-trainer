// The eight stations of the journey.
// Each one tells a bit of the story, shows what to do, and ends with an exercise.

import {
  BLANK,
  CORNERS,
  EDGES,
  MOVES,
  R,
  SOLVED,
  apply,
  colorsOf,
  inverseAll,
  isWholeTurn,
  parse,
  sameColors,
  scramble,
  slotDone,
} from './cube.ts'
import type { Color, Move, Piece, State, Sticker } from './cube.ts'
import { TRICKS, solve, stagesDone } from './solver.ts'
import type { TrickName } from './texts.ts'

type Moves = readonly Move[]

/** A cube with moves to try on it */
export interface Example {
  cube: State
  /** Glows */
  piece?: Piece
  moves: Moves
  trick?: TrickName
}

export interface Page extends Omit<Example, 'moves'> {
  text: string
  /** The text for cubes with another color than orange on the right */
  textsByRight?: Record<'r' | 'b', string>
  moves?: Moves
  /** Single stickers that glow */
  stickers?: number[]
  /** Yellow roofs, each with the cells that are yellow */
  pictures?: { cells: number[]; text: string }[]
  fromBelow?: boolean
}
type TrickPage = Page & { trick: TrickName }

export interface Station {
  title: string
  short: string
  pages: Page[]
}

/** The sheet with all tricks shows this next to the summary, to say how to hold the cube before the turns. */
interface OnSheet {
  /** The index of the page whose cube it is */
  sheetPage: number
}

interface Shortcut extends Station, OnSheet {
  summary: string
}

export interface Lesson extends Station, OnSheet {
  goal: string
  /** For the sheet */
  summary: string[]
  /** For the sheet, when the lesson has no trick to try there */
  example?: Example
  /** What the sheet says for when no piece fits */
  help?: string
  shortcut?: Shortcut
}

const { lift, liftBack, liftLeft, changeRight, changeLeft, door, carousel, swap } = TRICKS
const before = (moves: Moves, state: State = SOLVED) => apply(state, inverseAll(moves))
/** A change turns the whole cube, so the finished cube is turned as well to have green in front at the start. */
const beforeChange = (moves: Moves) =>
  before(
    moves,
    apply(
      SOLVED,
      moves.filter((move) => isWholeTurn(MOVES[move])),
    ),
  )
const times = (moves: Moves, count: number) => Array.from({ length: count }, () => moves).flat()

/** Whether a sticker matters, by the colors of its piece and its own color */
type Matters = (colors: Piece, color: Sticker) => boolean

/**
 * Turns all pieces grey that do not matter right now.
 * The middles always stay.
 */
function only(state: State, matters: Matters): State {
  const grey = [...state]
  for (const slot of [...EDGES, ...CORNERS]) {
    const colors = colorsOf(state, slot)
    slot.forEach((i) => {
      if (!matters(colors, state[i]!)) {
        grey[i] = 'x'
      }
    })
  }
  return grey
}

const whiteEdges: Matters = (colors) => colors.length === 2 && colors.includes('w')
const oneOf =
  (...pieces: string[]): Matters =>
  (colors) =>
    pieces.some((piece) => sameColors(piece, colors))
const ground: Matters = (colors) => colors.includes('w')
const twoFloors = (colors: Piece) => !colors.includes('y')
const yellowCross: Matters = (colors, color) => twoFloors(colors) || (colors.length === 2 && color === 'y')
const allButTopCorners: Matters = (colors) => twoFloors(colors) || colors.length === 2

const flower = apply(SOLVED, 'F F R R B B L L')

// The carousel ends with one turn of the top.
// Find the one that fits.
const TOP_TURNS: Moves[] = [['U'], ["U'"], ['U', 'U']]
const carouselEnd = TOP_TURNS.find((end) => {
  const start = before([...carousel, ...end])
  return slotDone(start, EDGES[0]!) && slotDone(start, EDGES[3]!)
})!
const carouselStart = before([...carousel, ...carouselEnd])

const headstandTwists: Moves = [...times(lift, 2), 'D', ...times(lift, 4), "D'"]
const headstandStart = before(headstandTwists, apply(SOLVED, ['x2']))

/** What the storm has left of the house */
export const STORM = apply(SOLVED, "R U F' L D' B R' U' F L'")

export const FIRST_MEETING: Station = {
  title: 'Das bunte Haus',
  short: 'Lerne den Würfel kennen',
  pages: [
    {
      text: 'Hallo! Ich bin Pippa, die Würfelmaus. Das hier ist mein buntes Haus. Das Haus hat drei Stockwerke.',
      cube: SOLVED,
    },
    {
      text: 'Heute Nacht war ein Sturm. Hui! Jetzt ist alles durcheinander. Hilfst du mir beim Aufräumen?',
      cube: STORM,
    },
    {
      text: 'Wir räumen von unten nach oben auf. Zuerst kommt der unterste Stock. Dann kommt der mittlere Stock. Zum Schluss kommt das Dach.',
      cube: only(SOLVED, twoFloors),
    },
    {
      text: 'Schaue auf die Mitte von jeder Seite. Die Mitten bleiben immer da. Ist die Mitte gelb? Dann wird die ganze Seite gelb.',
      cube: BLANK,
      stickers: [4, 13, 22],
    },
    {
      text: 'Das hier ist eine Kante. Eine Kante hat zwei Farben.',
      cube: only(SOLVED, (colors) => colors.length === 2),
      piece: ['y', 'g'],
    },
    {
      text: 'Und das ist eine Ecke. Eine Ecke hat drei Farben.',
      cube: only(SOLVED, (colors) => colors.length === 3),
      piece: ['y', 'g', 'o'],
    },
    {
      text: 'Jetzt drehen wir! Der Pfeil zeigt dir, wohin. Wische über den Würfel oder tippe auf den gelben Knopf.',
      cube: SOLVED,
      moves: parse("R R' U U' F F' L' L"),
    },
    {
      text: 'Nimm nun deinen eigenen Würfel in die Hand. Halte den Würfel so: Die gelbe Mitte ist oben. So bleibt der Würfel fast bis zum Schluss.',
      cube: BLANK,
      stickers: [4],
    },
  ],
}

const secondTwist = apply(headstandStart, [...times(lift, 2), 'D'])

/** An extra for users who know the lift well. It has no exercise and no star. */
export const SHORTCUT: Shortcut = {
  title: 'Die Abkürzung',
  short: 'Extra: Der Fahrstuhl fährt rückwärts',
  summary: 'Weiß ist vorne? Fahre einmal rückwärts. Beim Kopfstand: Gelb ist vorne? Fahre zweimal rückwärts.',
  sheetPage: 1,
  pages: [
    {
      text: 'Kennst du den Fahrstuhl schon gut? Dann zeige ich dir eine Abkürzung. Schaue auf die weiße Ecke. Das Weiß ist vorne.',
      cube: only(before(liftBack), ground),
      piece: ['w', 'g', 'o'],
    },
    {
      text: 'Vorwärts brauchst du hier fünf Fahrten. Rückwärts reicht eine Fahrt! Sprich laut mit: nach links, hoch, nach rechts, runter.',
      cube: only(before(liftBack), ground),
      piece: ['w', 'g', 'o'],
      moves: liftBack,
      trick: 'liftBack',
    },
    {
      text: 'Ist das Weiß an der Seite oder oben? Dann fahre vorwärts, so wie immer.',
      cube: only(before(lift), ground),
      piece: ['w', 'g', 'o'],
    },
    {
      text: 'Die Abkürzung hilft auch beim Kopfstand. Ist das Gelb der Ecke vorne? Dann fahre zweimal rückwärts.',
      cube: secondTwist,
      piece: colorsOf(secondTwist, CORNERS[4]!),
      moves: times(liftBack, 2),
      trick: 'liftBack',
    },
  ],
}

export const LESSONS: Lesson[] = [
  {
    title: 'Die Blume',
    short: 'Vier weiße Blätter um die gelbe Mitte',
    goal: 'Mache eine Blume: Rund um die gelbe Mitte sind vier weiße Blätter.',
    summary: ['Hole vier weiße Blätter nach oben zur gelben Mitte.'],
    sheetPage: 0,
    example: { cube: only(before(['R'], flower), whiteEdges), piece: ['w', 'o'], moves: ['R'] },
    pages: [
      {
        text: 'Zuerst pflanzen wir eine Blume aufs Dach. Die Mitte ist gelb. Rundherum wachsen vier weiße Blätter.',
        cube: only(flower, whiteEdges),
      },
      {
        text: 'Suche eine Kante mit Weiß. Steckt die Kante im mittleren Stock? Dann drehe die Kante nach oben.',
        cube: only(before(['R'], flower), whiteEdges),
        piece: ['w', 'o'],
        moves: ['R'],
      },
      {
        text: 'Liegt das Weiß ganz unten? Dann drehe die Seite zweimal.',
        cube: only(before(['F', 'F'], flower), whiteEdges),
        piece: ['w', 'g'],
        moves: ['F', 'F'],
      },
      {
        text: 'Hier zeigt das Weiß zur Seite. Drehe die Kante erst in den mittleren Stock. Von da kommt die Kante nach oben.',
        cube: only(before(['F', 'R'], flower), oneOf('wo', 'wb', 'wr')),
        piece: ['w', 'o'],
        moves: ['F', 'R'],
      },
      {
        text: 'Passe auf die fertigen Blätter auf! Ist ein Blatt im Weg? Dann drehe das Blatt oben erst zur Seite.',
        cube: only(before(['U', 'R'], flower), oneOf('wo', 'wg')),
        piece: ['w', 'o'],
        moves: ['U', 'R'],
      },
    ],
  },
  {
    title: 'Das weiße Kreuz',
    short: 'Die Blätter kommen nach unten',
    goal: 'Bringe alle vier weißen Blätter nach unten. Jedes Blatt muss auch zur Mitte seiner Seite passen.',
    summary: [
      'Jedes Blatt muss zur Mitte seiner Seite passen.',
      'Drehe oben, bis das Blatt vorne zur Mitte passt.',
      'Dann drehe vorne zweimal.',
    ],
    sheetPage: 3,
    example: { cube: only(before(['U'], flower), whiteEdges), piece: ['w', 'g'], moves: ['U', 'F', 'F'] },
    pages: [
      {
        text: 'Die Blätter fallen nach unten. Dort liegen die Blätter wie ein weißes Kreuz. Wir schauen von unten auf den Würfel.',
        cube: only(SOLVED, whiteEdges),
        fromBelow: true,
      },
      {
        text: 'Das ist unser Ziel: Jedes Blatt passt auch zu seiner Seite. Das Blatt hier ist weiß und grün. Also gehört das Blatt zur grünen Mitte.',
        cube: only(SOLVED, whiteEdges),
        piece: ['w', 'g'],
      },
      {
        text: 'Ein Blatt hat noch eine zweite Farbe. Drehe oben, bis vorne beide Farben gleich sind: das Blatt und die Mitte.',
        cube: only(before(['U'], flower), whiteEdges),
        piece: ['w', 'g'],
        moves: ['U'],
      },
      {
        text: 'Grün passt zu Grün! Jetzt drehe vorne zweimal. Schon ist das Blatt unten.',
        cube: only(flower, whiteEdges),
        piece: ['w', 'g'],
        moves: ['F', 'F'],
      },
      {
        text: 'Dann drehe den ganzen Würfel. Die nächste Seite kommt nach vorne. Drehe wieder oben, bis das Blatt passt. Dann drehe vorne zweimal.',
        cube: only(apply(flower, "F F U'"), whiteEdges),
        piece: ['w', 'o'],
        moves: ['y', 'U', 'F', 'F'],
      },
    ],
  },
  {
    title: 'Der Fahrstuhl',
    short: 'Die weißen Ecken kommen nach unten',
    goal: 'Bringe die vier weißen Ecken nach unten. Jede Ecke gehört zwischen ihre zwei anderen Farben. Dann ist der unterste Stock fertig.',
    summary: [
      'Die weiße Ecke ist oben, vorne rechts. Der Platz für die Ecke ist genau darunter.',
      'Der Platz ist zwischen den zwei anderen Farben der Ecke.',
      'Fahre Fahrstuhl, bis die Ecke richtig sitzt.',
    ],
    shortcut: SHORTCUT,
    help: 'Oben ist keine weiße Ecke? Halte die falsche Ecke unten vorne rechts. Fahre einmal Fahrstuhl.',
    sheetPage: 4,
    pages: [
      {
        text: 'Das Kreuz ist unten. Nun fehlen dort noch vier Ecken. Die Ecken fahren mit dem Fahrstuhl.',
        cube: only(SOLVED, ground),
        fromBelow: true,
      },
      {
        text: 'Suche oben eine Ecke mit Weiß. Diese Ecke ist auch noch grün und orange. Also gehört die Ecke zwischen Grün und Orange.',
        textsByRight: {
          r: 'Suche oben eine Ecke mit Weiß. Diese Ecke ist auch noch grün und rot. Also gehört die Ecke zwischen Grün und Rot.',
          b: 'Suche oben eine Ecke mit Weiß. Diese Ecke ist auch noch grün und blau. Also gehört die Ecke zwischen Grün und Blau.',
        },
        cube: only(before(lift), ground),
        piece: ['w', 'g', 'o'],
      },
      {
        text: 'Drehe oben, bis die Ecke genau über ihrem Platz ist. Der Platz muss vorne rechts sein.',
        cube: only(before(['U', ...lift]), ground),
        piece: ['w', 'g', 'o'],
        moves: ['U'],
      },
      {
        text: 'Hier sind Grün und Orange vertauscht. Das macht nichts! Die Ecke ist trotzdem zwischen Grün und Orange. Der Fahrstuhl dreht die Ecke richtig.',
        textsByRight: {
          r: 'Hier sind Grün und Rot vertauscht. Das macht nichts! Die Ecke ist trotzdem zwischen Grün und Rot. Der Fahrstuhl dreht die Ecke richtig.',
          b: 'Hier sind Grün und Blau vertauscht. Das macht nichts! Die Ecke ist trotzdem zwischen Grün und Blau. Der Fahrstuhl dreht die Ecke richtig.',
        },
        cube: only(before(times(lift, 3)), ground),
        piece: ['w', 'g', 'o'],
      },
      {
        text: 'Einsteigen, bitte! Sprich laut mit: hoch, nach links, runter, nach rechts.',
        cube: only(before(lift), ground),
        piece: ['w', 'g', 'o'],
        moves: lift,
        trick: 'lift',
      },
      {
        text: 'Manchmal sitzt die Ecke noch nicht richtig. Dann fahre einfach weiter. Es kann bis zu fünf Fahrten dauern.',
        cube: only(before(times(lift, 3)), ground),
        piece: ['w', 'g', 'o'],
        moves: times(lift, 3),
        trick: 'lift',
      },
      {
        text: 'Oben ist keine weiße Ecke mehr? Dann sitzt eine weiße Ecke unten falsch. Halte diese Ecke vorne rechts. Nach einer Fahrt ist die Ecke oben.',
        cube: only(before(times(lift, 4)), ground),
        piece: ['w', 'g', 'o'],
        moves: lift,
        trick: 'lift',
      },
    ],
  },
  {
    title: 'Zwei Fahrstühle',
    short: 'Der mittlere Stock wird fertig',
    goal: 'Mache den mittleren Stock fertig. Vier Kanten ohne Gelb müssen dorthin.',
    summary: [
      'Suche oben eine Kante ohne Gelb.',
      'Drehe oben, bis die Kante vorne zur Mitte passt.',
      'Schaue von oben auf die Kante. Die Farbe oben zeigt dir die Richtung.',
    ],
    help: 'Oben hat jede Kante Gelb? Halte die falsche Kante vorne rechts. Steige einmal nach rechts um.',
    sheetPage: 4,
    pages: [
      {
        text: 'Der unterste Stock ist fertig. Prima! Im mittleren Stock fehlen noch vier Kanten. Dafür brauchen wir zwei Fahrstühle.',
        cube: only(SOLVED, twoFloors),
      },
      {
        text: 'Den rechten Fahrstuhl kennst du schon. Links ist auch ein Fahrstuhl. Sprich laut mit: hoch, nach rechts, runter, nach links.',
        cube: only(before(liftLeft), ground),
        piece: ['w', 'g', 'r'],
        moves: liftLeft,
      },
      {
        text: 'Suche oben eine Kante ohne Gelb. Drehe oben, bis die Kante vorne zur Mitte passt.',
        cube: only(beforeChange(['U', ...changeRight]), twoFloors),
        piece: ['g', 'o'],
        moves: ['U'],
      },
      {
        text: 'Schaue jetzt von oben auf die Kante. Du siehst Orange. Die orange Seite ist rechts. Also muss die Kante nach rechts.',
        textsByRight: {
          r: 'Schaue jetzt von oben auf die Kante. Du siehst Rot. Die rote Seite ist rechts. Also muss die Kante nach rechts.',
          b: 'Schaue jetzt von oben auf die Kante. Du siehst Blau. Die blaue Seite ist rechts. Also muss die Kante nach rechts.',
        },
        cube: only(beforeChange(changeRight), twoFloors),
        piece: ['g', 'o'],
      },
      {
        text: 'Zuerst nimmt die Kante Anlauf nach links. Dann fahre mit dem rechten Fahrstuhl. Drehe den ganzen Würfel nach links. Nun fahre mit dem linken Fahrstuhl.',
        cube: only(beforeChange(changeRight), twoFloors),
        piece: ['g', 'o'],
        moves: changeRight,
        trick: 'changeRight',
      },
      {
        text: 'Muss die Kante nach links? Dann geht alles genau andersherum.',
        cube: only(beforeChange(changeLeft), twoFloors),
        piece: ['g', 'r'],
        moves: changeLeft,
        trick: 'changeLeft',
      },
      {
        text: 'Oben hat jede Kante Gelb? Dann sitzt eine Kante im mittleren Stock falsch. Halte diese Kante vorne rechts. Steige einmal nach rechts um. Dann ist die Kante wieder oben.',
        cube: only(beforeChange([...changeRight, "y'", 'U', ...changeRight]), twoFloors),
        piece: ['g', 'o'],
        moves: changeRight,
        trick: 'changeRight',
      },
    ],
  },
  {
    title: 'Das gelbe Kreuz',
    short: 'Oben leuchtet ein gelbes Kreuz',
    goal: 'Mache oben ein gelbes Kreuz.',
    summary: [
      'Der Haken muss nach hinten und nach links zeigen. Der Strich muss quer liegen.',
      'Mache die Haustür, bis das Kreuz da ist.',
    ],
    sheetPage: 1,
    pages: [
      {
        text: 'Jetzt fehlt nur noch das Dach. Wir fangen mit einem gelben Kreuz an.',
        cube: only(SOLVED, yellowCross),
      },
      {
        text: 'Schaue von oben auf dein Dach. Die Ecken sind noch egal. Was siehst du?',
        cube: only(before(door), yellowCross),
        pictures: [
          { cells: [4], text: 'Punkt' },
          { cells: [1, 3, 4], text: 'Haken' },
          { cells: [3, 4, 5], text: 'Strich' },
        ],
      },
      {
        text: 'Siehst du den Strich? Halte den Strich quer. Dann gehe ins Haus: Tür auf, Fahrstuhl fahren, Tür zu.',
        cube: only(before(door), yellowCross),
        moves: door,
        trick: 'door',
      },
      {
        text: 'Siehst du den Haken? Der Haken muss nach hinten und nach links zeigen. Mache die Haustür zweimal.',
        cube: only(before(times(door, 2)), yellowCross),
        moves: times(door, 2),
        trick: 'door',
      },
      {
        text: 'Siehst du nur den Punkt? Mache die Haustür einmal. Dann hast du einen Haken. Den Rest kennst du schon.',
        cube: only(before([...door, 'U', 'U', ...times(door, 2)]), yellowCross),
        moves: door,
        trick: 'door',
      },
    ],
  },
  {
    title: 'Das Karussell',
    short: 'Das gelbe Kreuz passt zu den Seiten',
    goal: 'Alle vier gelben Kanten sollen zu ihren Seiten passen.',
    summary: [
      'Drehe oben, bis zwei Kanten passen. Halte eine Kante hinten und eine rechts.',
      'Am Ende drehe oben, bis alles passt.',
    ],
    help: 'Die passenden Kanten liegen gegenüber? Fahre einmal Karussell. Dann suche noch einmal.',
    sheetPage: 3,
    pages: [
      {
        text: 'Dein Kreuz leuchtet! Jede gelbe Kante hat noch eine zweite Farbe. Die zweite Farbe soll auch zur Mitte passen.',
        cube: only(SOLVED, allButTopCorners),
      },
      {
        text: 'Drehe oben, bis zwei Kanten zu ihren Seiten passen. Passt keine Kante oder nur eine? Dann drehe weiter. Bald passen zwei Kanten.',
        cube: only(before(['U'], carouselStart), allButTopCorners),
        moves: ['U'],
      },
      {
        text: 'Halte den Würfel jetzt so: Eine passende Kante ist hinten, die andere ist rechts.',
        cube: only(before(['y'], carouselStart), allButTopCorners),
        moves: ['y'],
      },
      {
        text: 'Alle einsteigen, das Karussell fährt los! Am Ende drehe oben, bis alles passt.',
        cube: only(carouselStart, allButTopCorners),
        moves: [...carousel, ...carouselEnd],
        trick: 'carousel',
      },
      {
        text: 'Liegen die zwei passenden Kanten genau gegenüber? Dann lasse das Karussell einmal fahren. Danach suche noch einmal.',
        cube: only(before([...carousel, "y'", ...carousel, 'U']), allButTopCorners),
        moves: carousel,
        trick: 'carousel',
      },
    ],
  },
  {
    title: 'Bäumchen, wechsle dich',
    short: 'Jede Ecke findet ihren Platz',
    goal: 'Bringe jede Ecke an ihren Platz. Die Ecken dürfen noch verdreht sein.',
    summary: [
      'Suche eine Ecke, bei der die drei Farben schon passen. Halte die Ecke vorne rechts.',
      'Mache den Trick, bis bei jeder Ecke die drei Farben passen. Die Farben dürfen vertauscht sein.',
    ],
    help: 'Es passt keine Ecke? Mache den Trick einmal. Dann suche noch einmal.',
    sheetPage: 2,
    pages: [
      {
        text: 'Kennst du das Spiel „Bäumchen, wechsle dich“? Das spielen jetzt die Ecken. Die Ecken tauschen ihre Plätze.',
        cube: before(swap),
      },
      {
        text: 'Suche eine Ecke, bei der die drei Farben schon passen. Die Farben gehören zu den drei Seiten daneben. Die Farben dürfen vertauscht sein!',
        cube: before(swap),
        piece: ['y', 'g', 'o'],
      },
      {
        text: 'Halte diese Ecke vorne rechts. Diese Ecke bleibt da. Die drei anderen Ecken wechseln jetzt.',
        cube: before(swap),
        piece: ['y', 'g', 'o'],
        moves: swap,
        trick: 'swap',
      },
      {
        text: 'Passt noch keine Ecke? Dann mache den Trick einmal. Danach passt eine Ecke. Manchmal brauchst du den Trick auch zweimal.',
        cube: before([...swap, "y'", ...swap]),
        moves: swap,
        trick: 'swap',
      },
    ],
  },
  {
    title: 'Der Kopfstand',
    short: 'Die letzten Ecken drehen sich um',
    goal: 'Drehe die letzten Ecken richtig herum. Dann ist der ganze Würfel fertig!',
    summary: [
      'Stelle den Würfel auf den Kopf. Die verdrehte Ecke ist unten vorne rechts.',
      'Fahre Fahrstuhl, bis das Gelb nach unten zeigt.',
      'Dann drehe nur unten zur nächsten Ecke.',
    ],
    sheetPage: 1,
    pages: [
      {
        text: 'Fast geschafft! Alle Kanten und Ecken sind am richtigen Platz. Nur ein paar Ecken sind noch verdreht. Dafür macht der Würfel einen Kopfstand.',
        cube: apply(headstandStart, ['x2']),
        moves: ['x2'],
      },
      {
        text: 'Gelb ist jetzt unten. Eine verdrehte Ecke ist vorne rechts. Fahre Fahrstuhl, bis das Gelb der Ecke nach unten zeigt.',
        cube: headstandStart,
        piece: ['y', 'b', 'o'],
        moves: times(lift, 2),
        trick: 'lift',
      },
      {
        text: 'Huch, sieht das wild aus! Keine Angst, das muss so sein. Fahre jede Fahrt ganz zu Ende.',
        cube: apply(headstandStart, times(lift, 2)),
      },
      {
        text: 'Jetzt aufgepasst: Halte den Würfel still! Drehe nur unten, bis die nächste verdrehte Ecke vorne rechts ist.',
        cube: apply(headstandStart, times(lift, 2)),
        moves: ['D'],
      },
      {
        text: 'Und wieder Fahrstuhl fahren, bis das Gelb nach unten zeigt. Hier brauchst du vier Fahrten.',
        cube: secondTwist,
        moves: times(lift, 4),
        trick: 'lift',
      },
      {
        text: 'Alle Ecken sind richtig? Dann drehe unten, bis alles passt. Tadaa!',
        cube: apply(headstandStart, headstandTwists.slice(0, -1)),
        moves: ["D'"],
      },
    ],
  },
]

/** What the mouse says on a page to a user whose cube has these middles */
export function textFor({ text, textsByRight }: Page, centers: readonly Color[]) {
  const right = centers[R]
  return right === 'r' || right === 'b' ? (textsByRight?.[right] ?? text) : text
}

const isTrickPage = (page: Page): page is TrickPage => Boolean(page.trick)

/** The first page about each trick of a lesson, which shows the trick once from the right start */
export const trickPages = ({ pages }: Station) =>
  pages.filter(isTrickPage).filter(({ trick }, i, all) => all.findIndex((page) => page.trick === trick) === i)

/** The page about the case that the help of a lesson is for */
export const helpPage = ({ pages }: Station) => pages.at(-1)!

/** A mixed cube on which exactly the stages before the given one are done. */
export function exerciseFor(stage: number, mix: () => Moves = scramble) {
  for (;;) {
    const { state } = solve(apply(SOLVED, mix()), stage)
    if (stagesDone(state) === stage) {
      return state
    }
  }
}
