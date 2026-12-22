// The eight stations of the journey. Each one tells a bit of the story, shows what to do, and ends with an exercise.
// Every page: text, the cube it shows, and maybe moves to try, a piece or single stickers that glow, a
// trick name or small pictures. The summary of a lesson is for the sheet with all tricks.

import {
  BLANK,
  CORNERS,
  EDGES,
  SOLVED,
  apply,
  colorsOf,
  inverseAll,
  parse,
  sameColors,
  scramble,
  slotDone,
} from './cube.js'
import { TRICKS, solve, stagesDone } from './solver.js'

const { lift, slideRight, slideLeft, door, carousel, swap } = TRICKS
const before = (moves, state = SOLVED) => apply(state, inverseAll(moves))
const times = (moves, count) => Array(count).fill(moves).flat()

/** Turns all pieces grey that do not matter right now. The middles always stay. */
function only(state, matters) {
  const grey = [...state]
  for (const slot of [...EDGES, ...CORNERS]) {
    const colors = colorsOf(state, slot)
    slot.forEach((i) => {
      if (!matters(colors, state[i])) {
        grey[i] = 'x'
      }
    })
  }
  return grey
}

const whiteEdges = (colors) => colors.length === 2 && colors.includes('w')
const oneOf =
  (...pieces) =>
  (colors) =>
    pieces.some((piece) => sameColors(piece, colors))
const ground = (colors) => colors.includes('w')
const twoFloors = (colors) => !colors.includes('y')
const yellowCross = (colors, color) => twoFloors(colors) || (colors.length === 2 && color === 'y')
const allButTopCorners = (colors) => twoFloors(colors) || colors.length === 2

const flower = apply(SOLVED, 'F F R R B B L L')

// The carousel ends with one turn of the top. Find the one that fits.
const carouselEnd = [['U'], ["U'"], ['U', 'U']].find((end) => {
  const start = before([...carousel, ...end])
  return slotDone(start, EDGES[0]) && slotDone(start, EDGES[3])
})
const carouselStart = before([...carousel, ...carouselEnd])

const headstandTwists = [...times(lift, 2), 'D', ...times(lift, 4), "D'"]
const headstandStart = before(headstandTwists, apply(SOLVED, ['x2']))

/** What the storm has left of the house */
export const STORM = apply(SOLVED, "R U F' L D' B R' U' F L'")

export const FIRST_MEETING = {
  title: 'Das bunte Haus',
  short: 'Lern den Würfel kennen',
  pages: [
    {
      text: 'Hallo! Ich bin Pippa, die Würfelmaus. Das hier ist mein buntes Haus. Es hat drei Stockwerke.',
      cube: SOLVED,
    },
    {
      text: 'Heute Nacht war ein Sturm. Hui! Jetzt ist alles durcheinander. Hilfst du mir beim Aufräumen?',
      cube: STORM,
    },
    {
      text: 'Schau auf die Mitte von jeder Seite. Die Mitten bleiben immer da. Ist die Mitte gelb? Dann wird die ganze Seite gelb.',
      cube: BLANK,
      stickers: [4, 13, 22],
    },
    {
      text: 'Das hier ist eine Kante. Sie hat zwei Farben.',
      cube: only(SOLVED, (colors) => colors.length === 2),
      piece: ['y', 'g'],
    },
    {
      text: 'Und das ist eine Ecke. Sie hat drei Farben.',
      cube: only(SOLVED, (colors) => colors.length === 3),
      piece: ['y', 'g', 'o'],
    },
    {
      text: 'Jetzt drehen wir! Der Pfeil zeigt dir, wohin. Wisch über den Würfel oder tippe auf den gelben Knopf.',
      cube: SOLVED,
      moves: parse("R R' U U' F F' L' L"),
    },
    {
      text: 'Nimm nun deinen eigenen Würfel in die Hand. Halte ihn so: Die gelbe Mitte ist oben. So bleibt er fast bis zum Schluss.',
      cube: BLANK,
      stickers: [4],
    },
  ],
}

export const LESSONS = [
  {
    title: 'Die Blume',
    short: 'Vier weiße Blätter um die gelbe Mitte',
    goal: 'Mach eine Blume: Rund um die gelbe Mitte sind vier weiße Blätter.',
    summary: ['Hol vier weiße Blätter nach oben zur gelben Mitte.'],
    pages: [
      {
        text: 'Zuerst pflanzen wir eine Blume aufs Dach. Die Mitte ist gelb. Rundherum wachsen vier weiße Blätter.',
        cube: only(flower, whiteEdges),
      },
      {
        text: 'Such eine Kante mit Weiß. Steckt sie im mittleren Stock? Dann dreh sie nach oben.',
        cube: only(before(['R'], flower), whiteEdges),
        piece: ['w', 'o'],
        moves: ['R'],
      },
      {
        text: 'Liegt das Weiß ganz unten? Dann dreh die Seite zweimal.',
        cube: only(before(['F', 'F'], flower), whiteEdges),
        piece: ['w', 'g'],
        moves: ['F', 'F'],
      },
      {
        text: 'Hier zeigt das Weiß zur Seite. Dreh die Kante erst in den mittleren Stock. Von da kommt sie nach oben.',
        cube: only(before(['F', 'R'], flower), oneOf('wo', 'wb', 'wr')),
        piece: ['w', 'o'],
        moves: ['F', 'R'],
      },
      {
        text: 'Pass auf die fertigen Blätter auf! Ist ein Blatt im Weg? Dann dreh es oben erst zur Seite.',
        cube: only(before(['U', 'R'], flower), oneOf('wo', 'wg')),
        piece: ['w', 'o'],
        moves: ['U', 'R'],
      },
    ],
  },
  {
    title: 'Das weiße Kreuz',
    short: 'Die Blätter kommen nach unten',
    goal: 'Bring alle vier weißen Blätter nach unten. Dort wird ein weißes Kreuz daraus.',
    summary: ['Dreh oben, bis das Blatt vorne zur Mitte passt.', 'Dann dreh vorne zweimal.'],
    pages: [
      {
        text: 'Die Blätter fallen nach unten. Dort liegen sie wie ein weißes Kreuz. Wir schauen von unten auf den Würfel.',
        cube: only(SOLVED, whiteEdges),
        fromBelow: true,
      },
      {
        text: 'Ein Blatt hat noch eine zweite Farbe. Dreh oben, bis vorne beide Farben gleich sind: das Blatt und die Mitte.',
        cube: only(before(['U'], flower), whiteEdges),
        piece: ['w', 'g'],
        moves: ['U'],
      },
      {
        text: 'Grün passt zu Grün! Jetzt dreh vorne zweimal. Schon ist das Blatt unten.',
        cube: only(flower, whiteEdges),
        piece: ['w', 'g'],
        moves: ['F', 'F'],
      },
      {
        text: 'Dann dreh den ganzen Würfel. Die nächste Seite kommt nach vorne. Hier geht es genauso.',
        cube: only(apply(flower, 'F F'), whiteEdges),
        piece: ['w', 'o'],
        moves: ['y', 'F', 'F'],
      },
    ],
  },
  {
    title: 'Der Fahrstuhl',
    short: 'Die weißen Ecken kommen nach unten',
    goal: 'Bring die vier weißen Ecken nach unten. Dann ist der unterste Stock fertig.',
    summary: [
      'Die Ecke ist oben, vorne rechts. Ihr Platz ist genau darunter.',
      'Fahr Fahrstuhl, bis sie richtig sitzt.',
    ],
    pages: [
      {
        text: 'Das Kreuz ist unten. Nun fehlen dort noch vier Ecken. Die Ecken fahren mit dem Fahrstuhl.',
        cube: only(SOLVED, ground),
        fromBelow: true,
      },
      {
        text: 'Such oben eine Ecke mit Weiß. Diese hier ist auch noch grün und orange. Also wohnt sie zwischen Grün und Orange.',
        cube: only(before(lift), ground),
        piece: ['w', 'g', 'o'],
      },
      {
        text: 'Dreh oben, bis die Ecke genau über ihrem Platz ist. Der Platz muss vorne rechts sein.',
        cube: only(before(['U', ...lift]), ground),
        piece: ['w', 'g', 'o'],
        moves: ['U'],
      },
      {
        text: 'Einsteigen, bitte! Sprich laut mit: hoch, nach links, runter, nach rechts.',
        cube: only(before(lift), ground),
        piece: ['w', 'g', 'o'],
        moves: lift,
        trick: 'lift',
      },
      {
        text: 'Manchmal sitzt die Ecke noch nicht richtig. Dann fahr einfach weiter. Es kann bis zu fünf Fahrten dauern.',
        cube: only(before(times(lift, 3)), ground),
        piece: ['w', 'g', 'o'],
        moves: times(lift, 3),
        trick: 'lift',
      },
      {
        text: 'Oben ist keine weiße Ecke mehr? Dann sitzt eine unten falsch. Halte sie vorne rechts. Eine Fahrt, und sie ist oben.',
        cube: only(before(times(lift, 4)), ground),
        piece: ['w', 'g', 'o'],
        moves: lift,
        trick: 'lift',
      },
    ],
  },
  {
    title: 'Die Rutsche',
    short: 'Der mittlere Stock wird fertig',
    goal: 'Mach den mittleren Stock fertig. Vier Kanten ohne Gelb müssen dorthin.',
    summary: ['Such oben eine Kante ohne Gelb.', 'Dreh oben, bis sie vorne zur Mitte passt.'],
    pages: [
      {
        text: 'Der unterste Stock ist fertig. Prima! Im mittleren Stock fehlen noch vier Kanten. Sie kommen auf die Rutsche.',
        cube: only(SOLVED, twoFloors),
      },
      {
        text: 'Such oben eine Kante ohne Gelb. Dreh oben, bis sie vorne zur Mitte passt.',
        cube: only(before(['U', ...slideRight]), twoFloors),
        piece: ['g', 'o'],
        moves: ['U'],
      },
      {
        text: 'Schau jetzt von oben auf die Kante. Du siehst Orange. Die orange Seite ist rechts. Also muss die Kante nach rechts.',
        cube: only(before(slideRight), twoFloors),
        piece: ['g', 'o'],
      },
      {
        text: 'Die Kante nimmt Anlauf. Sie läuft zuerst von der Rutsche weg. Dann saust sie nach rechts hinunter.',
        cube: only(before(slideRight), twoFloors),
        piece: ['g', 'o'],
        moves: slideRight,
        trick: 'slideRight',
      },
      {
        text: 'Muss die Kante nach links? Dann geht alles genau andersherum.',
        cube: only(before(slideLeft), twoFloors),
        piece: ['g', 'r'],
        moves: slideLeft,
        trick: 'slideLeft',
      },
      {
        text: 'Oben hat jede Kante Gelb? Dann sitzt eine Kante im mittleren Stock falsch. Rutsche einmal, und sie ist wieder oben.',
        cube: only(before([...slideRight, 'U', 'U', ...slideRight]), twoFloors),
        piece: ['g', 'o'],
        moves: slideRight,
        trick: 'slideRight',
      },
    ],
  },
  {
    title: 'Das gelbe Kreuz',
    short: 'Oben leuchtet ein gelbes Kreuz',
    goal: 'Mach oben ein gelbes Kreuz.',
    summary: [
      'Punkt: Mach die Haustür. Haken: Er zeigt nach hinten und links. Strich: Er liegt quer.',
      'Mach die Haustür, bis das Kreuz da ist.',
    ],
    pages: [
      {
        text: 'Jetzt fehlt nur noch das Dach. Wir fangen mit einem gelben Kreuz an.',
        cube: only(SOLVED, yellowCross),
      },
      {
        text: 'Schau von oben auf dein Dach. Die Ecken sind noch egal. Was siehst du?',
        cube: only(before(door), yellowCross),
        pictures: [
          { cells: [4], text: 'Punkt' },
          { cells: [1, 3, 4], text: 'Haken' },
          { cells: [3, 4, 5], text: 'Strich' },
        ],
      },
      {
        text: 'Beim Strich: Halte ihn quer. Dann geh ins Haus: Tür auf, Fahrstuhl fahren, Tür zu.',
        cube: only(before(door), yellowCross),
        moves: door,
        trick: 'door',
      },
      {
        text: 'Beim Haken: Er muss nach hinten und nach links zeigen. Mach die Haustür zweimal.',
        cube: only(before(times(door, 2)), yellowCross),
        moves: times(door, 2),
        trick: 'door',
      },
      {
        text: 'Siehst du nur den Punkt? Mach die Haustür einmal. Dann hast du einen Haken. Den Rest kennst du schon.',
        cube: only(before([...times(door, 2), 'U', 'U', ...door]), yellowCross),
        moves: door,
        trick: 'door',
      },
    ],
  },
  {
    title: 'Das Karussell',
    short: 'Das gelbe Kreuz passt zu den Seiten',
    goal: 'Alle vier gelben Kanten sollen zu ihren Seiten passen.',
    summary: ['Zwei Kanten passen: eine hinten, eine rechts.', 'Am Ende dreh oben, bis alles passt.'],
    pages: [
      {
        text: 'Dein Kreuz leuchtet! Jede gelbe Kante hat noch eine zweite Farbe. Die soll auch zur Mitte passen.',
        cube: only(SOLVED, allButTopCorners),
      },
      {
        text: 'Dreh oben, bis zwei Kanten zu ihren Seiten passen.',
        cube: only(before(['U'], carouselStart), allButTopCorners),
        moves: ['U'],
      },
      {
        text: 'Halte den Würfel jetzt so: Eine passende Kante ist hinten, die andere ist rechts.',
        cube: only(before(['y'], carouselStart), allButTopCorners),
        moves: ['y'],
      },
      {
        text: 'Alle einsteigen, das Karussell fährt los! Am Ende dreh oben, bis alles passt.',
        cube: only(carouselStart, allButTopCorners),
        moves: [...carousel, ...carouselEnd],
        trick: 'carousel',
      },
      {
        text: 'Liegen die zwei passenden Kanten genau gegenüber? Dann lass das Karussell einmal fahren. Danach such noch einmal.',
        cube: only(SOLVED, allButTopCorners),
      },
    ],
  },
  {
    title: 'Bäumchen, wechsle dich',
    short: 'Jede Ecke findet ihren Platz',
    goal: 'Bring jede Ecke an ihren Platz. Sie darf dort noch verdreht sein.',
    summary: ['Die richtige Ecke ist vorne rechts.'],
    pages: [
      {
        text: 'Kennst du das Spiel „Bäumchen, wechsle dich“? Das spielen jetzt die Ecken. Sie tauschen ihre Plätze.',
        cube: before(swap),
      },
      {
        text: 'Such eine Ecke, die schon richtig wohnt. Ihre drei Farben gehören zu den drei Seiten neben ihr. Verdreht ist auch gut!',
        cube: before(swap),
        piece: ['y', 'g', 'o'],
      },
      {
        text: 'Halte diese Ecke vorne rechts. Sie bleibt da. Die drei anderen wechseln jetzt.',
        cube: before(swap),
        piece: ['y', 'g', 'o'],
        moves: swap,
        trick: 'swap',
      },
      {
        text: 'Passt noch keine Ecke? Dann mach den Trick einmal. Danach passt eine. Manchmal brauchst du den Trick auch zweimal.',
        cube: before(swap),
      },
    ],
  },
  {
    title: 'Der Kopfstand',
    short: 'Die letzten Ecken drehen sich um',
    goal: 'Dreh die letzten Ecken richtig herum. Dann ist der ganze Würfel fertig!',
    summary: [
      'Stell den Würfel auf den Kopf. Die verdrehte Ecke ist unten vorne rechts.',
      'Fahr Fahrstuhl, bis das Gelb nach unten zeigt.',
      'Dann dreh nur unten zur nächsten Ecke.',
    ],
    pages: [
      {
        text: 'Fast geschafft! Jeder Stein ist zu Hause. Nur ein paar Ecken sind noch verdreht. Dafür macht der Würfel einen Kopfstand.',
        cube: apply(headstandStart, ['x2']),
        moves: ['x2'],
      },
      {
        text: 'Gelb ist jetzt unten. Eine verdrehte Ecke ist vorne rechts. Fahr Fahrstuhl, bis ihr Gelb nach unten zeigt.',
        cube: headstandStart,
        piece: ['y', 'b', 'o'],
        moves: times(lift, 2),
        trick: 'lift',
      },
      {
        text: 'Huch, sieht das wild aus! Keine Angst, das muss so sein. Fahr jede Fahrt ganz zu Ende.',
        cube: apply(headstandStart, times(lift, 2)),
      },
      {
        text: 'Jetzt aufgepasst: Halte den Würfel still! Dreh nur unten, bis die nächste verdrehte Ecke vorne rechts ist.',
        cube: apply(headstandStart, times(lift, 2)),
        moves: ['D'],
      },
      {
        text: 'Und wieder Fahrstuhl fahren, bis das Gelb nach unten zeigt. Hier brauchst du vier Fahrten.',
        cube: apply(headstandStart, [...times(lift, 2), 'D']),
        moves: times(lift, 4),
        trick: 'lift',
      },
      {
        text: 'Alle Ecken sind richtig? Dann dreh unten, bis alles passt. Tadaa!',
        cube: apply(headstandStart, headstandTwists.slice(0, -1)),
        moves: ["D'"],
      },
    ],
  },
]

/** A mixed cube on which exactly the stages before the given one are done. */
export function exerciseFor(stage, mix = scramble) {
  for (;;) {
    const { state } = solve(apply(SOLVED, mix()), stage)
    if (stagesDone(state) === stage) {
      return state
    }
  }
}
