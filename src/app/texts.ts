// All words of the helper mouse for moves, steps and problems, and of the raven.
// Short sentences, words that the users know.
// After a change here or in lessons.ts, "npm run tts" records what is new.

import { B, D, F, L, R, U } from './cube.ts'
import type { Color, FACES, Move } from './cube.ts'
import type { Problem } from './problem.ts'

export const MOVE_TEXTS: Record<Move, string> = {
  R: 'rechts hoch',
  "R'": 'rechts runter',
  L: 'links runter',
  "L'": 'links hoch',
  U: 'oben nach links',
  "U'": 'oben nach rechts',
  D: 'unten nach rechts',
  "D'": 'unten nach links',
  F: 'vorne rechts herum',
  "F'": 'vorne links herum',
  B: 'hinten nach links',
  "B'": 'hinten nach rechts',
  M: 'Mitte runter',
  "M'": 'Mitte hoch',
  E: 'Mitte nach rechts',
  "E'": 'Mitte nach links',
  S: 'Mitte rechts herum',
  "S'": 'Mitte links herum',
  x: 'ganzer Würfel nach hinten',
  "x'": 'ganzer Würfel nach vorne',
  x2: 'auf den Kopf stellen',
  y: 'ganzer Würfel nach links',
  "y'": 'ganzer Würfel nach rechts',
  z: 'ganzer Würfel rechts herum',
  "z'": 'ganzer Würfel links herum',
}

export const COLOR_NAMES: Record<Color, string> = { y: 'Gelb', w: 'Weiß', g: 'Grün', o: 'Orange', b: 'Blau', r: 'Rot' }

export const TRICK_NAMES = {
  lift: 'Der Fahrstuhl',
  liftBack: 'Der Fahrstuhl rückwärts',
  changeRight: 'Umsteigen nach rechts',
  changeLeft: 'Umsteigen nach links',
  door: 'Die Haustür',
  carousel: 'Das Karussell',
  swap: 'Bäumchen, wechsle dich',
}
/** The tricks that have a name for the user */
export type TrickName = keyof typeof TRICK_NAMES

/** What the mouse says for each step of the solver. */
export const STEP_TEXTS = {
  yellowTop: 'Halte den Würfel so: Die gelbe Mitte ist oben.',

  holdPetal:
    'Die blinkende Kante ist ein Blatt für unsere Blume. Drehe den ganzen Würfel, damit du gut an die Kante herankommst.',
  petalMiddle: 'Das Blatt steckt im mittleren Stock. Drehe das Blatt nach oben zur gelben Mitte.',
  petalBottom: 'Das Blatt liegt ganz unten. Hole das Blatt nach oben zur gelben Mitte.',
  petalSide: 'Hier zeigt das Weiß zur Seite. Drehe das Blatt erst in den mittleren Stock und dann nach oben.',
  petalRoom: 'Oben ist ein Blatt im Weg. Drehe oben, bis der Platz frei ist.',

  crossHold: 'Drehe den ganzen Würfel. Vorne kommt jetzt eine neue Seite dran.',
  crossMatch: 'Drehe oben, bis das Blatt vorne zur Mitte passt. Beide Farben sind dann gleich.',
  crossDown: 'Passt! Drehe vorne zweimal. Dann ist das Blatt unten.',

  cornerHold:
    'Die blinkende Ecke soll nach unten. Drehe den ganzen Würfel, bis der Platz für die Ecke vorne rechts ist.',
  cornerAbove:
    'Drehe oben, bis die Ecke genau über ihrem Platz ist. Der Platz ist zwischen den zwei anderen Farben der Ecke.',
  cornerLift: 'Jetzt fährt der Fahrstuhl: hoch, nach links, runter, nach rechts.',
  cornerLiftAgain: 'Die Ecke sitzt noch nicht richtig. Fahre noch einmal Fahrstuhl.',
  liftBack: 'Du kennst die Abkürzung! Fahre weiter: hoch, nach rechts, runter.',
  liftBackAgain: 'Fahre noch einmal rückwärts.',
  cornerStuckHold: 'Diese Ecke sitzt unten falsch. Drehe den ganzen Würfel, bis die Ecke vorne rechts ist.',
  cornerStuck: 'Hole die Ecke mit dem Fahrstuhl nach oben.',

  edgeHold:
    'Die blinkende Kante hat kein Gelb. Die Kante gehört in den mittleren Stock. Drehe den ganzen Würfel, bis die passende Mitte vorne ist.',
  edgeMatch: 'Drehe oben, bis die Kante vorne zur Mitte passt.',
  runUpLeft: 'Schaue von oben auf die Kante. Diese Farbe gehört nach rechts. Zuerst nimmt die Kante Anlauf nach links.',
  runUpRight:
    'Schaue von oben auf die Kante. Diese Farbe gehört nach links. Zuerst nimmt die Kante Anlauf nach rechts.',
  rideRight: 'Jetzt fährt der rechte Fahrstuhl: hoch, nach links, runter, nach rechts.',
  rideLeft: 'Jetzt fährt der linke Fahrstuhl: hoch, nach rechts, runter, nach links.',
  changeToLeft: 'Unten fehlt jetzt eine Ecke. Das muss so sein! Umsteigen, bitte! Drehe den ganzen Würfel nach links.',
  changeToRight:
    'Unten fehlt jetzt eine Ecke. Das muss so sein! Umsteigen, bitte! Drehe den ganzen Würfel nach rechts.',
  edgeStuckHold: 'Diese Kante sitzt falsch. Drehe den ganzen Würfel, bis die Kante vorne rechts ist.',
  edgeStuck: 'Steige einmal nach rechts um. So kommt die Kante wieder nach oben. Drehe zuerst oben nach links.',

  doorDot: 'Oben siehst du nur einen gelben Punkt. Mache die Haustür. Dann siehst du einen Haken.',
  hookTurn: 'Oben siehst du einen gelben Haken. Drehe oben, bis der Haken nach hinten und nach links zeigt.',
  doorHook: 'Der Haken liegt richtig. Mache jetzt die Haustür.',
  barTurn: 'Oben siehst du einen gelben Strich. Drehe oben, bis der Strich quer liegt.',
  doorBar: 'Der Strich liegt quer. Mache die Haustür. Dann hast du das gelbe Kreuz!',

  carouselMatch: 'Drehe oben, bis zwei Kanten zu ihren Seiten passen.',
  carouselHold: 'Drehe den ganzen Würfel. Eine passende Kante kommt nach hinten, die andere nach rechts.',
  carousel: 'Jetzt fährt das Karussell. Danach passen alle vier Kanten zusammen.',
  carouselOpposite: 'Hier passen nie zwei Nachbarn. Lasse das Karussell einmal fahren. Dann klappt es.',
  topFinish: 'Drehe oben, bis alle vier Kanten zu ihren Seiten passen.',

  swapNone: 'Keine Ecke ist an ihrem Platz. Mache den Trick einmal. Dann ist eine Ecke richtig.',
  swapHold: 'Die blinkende Ecke ist schon an ihrem Platz. Drehe den ganzen Würfel, bis die Ecke vorne rechts ist.',
  swap: 'Die blinkende Ecke bleibt da. Die drei anderen Ecken spielen „Bäumchen, wechsle dich“.',

  headstand: 'Stelle den Würfel auf den Kopf. Gelb ist jetzt unten.',
  twistHold: 'Drehe den ganzen Würfel, bis eine verdrehte Ecke unten vorne rechts ist.',
  twistLift: 'Fahre Fahrstuhl, bis das Gelb der Ecke nach unten zeigt. Oben sieht es kurz wild aus. Das muss so sein!',
  twistLiftAgain: 'Noch eine Fahrt. Fahre immer ganz zu Ende.',
  twistNext: 'Diese Ecke ist fertig. Drehe jetzt nur unten, bis die nächste verdrehte Ecke vorne rechts ist.',
  twistFinish: 'Alle Ecken sind fertig! Drehe unten, bis alles passt.',
}
export type StepText = keyof typeof STEP_TEXTS

/** What the mouse says around the lessons and steps */
export const SAY = {
  hello: 'Hallo, ich bin Pippa! Ein Sturm war da. Jetzt ist mein buntes Haus ganz durcheinander. Hilfst du mir?',
  updateReady: 'Es gibt eine neue Würfelmaus! Tippe auf „Aktualisieren“. Dann geht es gleich weiter.',
  cannotDraw: 'Dein Gerät kann den Würfel leider nicht zeichnen. Probiere es mit einem anderen Browser.',

  journeyStart: 'Wir räumen Stück für Stück auf. Für jede Station bekommst du einen Stern.',
  journeyGoOn: 'Schön, dass du wieder da bist! Hier geht es weiter.',
  journeyDone: 'Du hast alle Sterne! Jetzt kannst du den Würfel ganz allein lösen.',
  yourTurn: 'Jetzt bist du dran!',
  starWon: 'Juhu, geschafft! Du bekommst einen Stern.',
  wonAlone: 'Das hast du ganz ohne Tipp geschafft! Dein Stern lacht.',
  tryAlone: 'Schaffst du es auch ohne Tipp? Dann lacht dein Stern.',
  lastStarWon: 'Juhu! Das ganze Haus ist aufgeräumt. Du kannst den Zauberwürfel lösen!',

  slipped: 'Hoppla, das war ein anderer Zug. Schaue auf den Pfeil.',
  lost: 'Hoppla, das war ein anderer Zug. Komm, wir drehen den Zug zurück.',
  playDone: 'Juhu, du hast es geschafft! Das ganze Haus ist wieder aufgeräumt.',
  playTidy: 'Hier ist alles ordentlich. Tippe auf „Mischen“. Dann kommt der Sturm!',

  myCube: 'Ist dein echter Würfel durcheinander? Zeige mir deinen Würfel! Dann lösen wir den Würfel zusammen.',
  myCubeGoOn: 'Dein Würfel ist noch nicht fertig. Sieht der Würfel noch genauso aus? Dann machen wir weiter.',
  myCubeFromBefore: 'Hier ist dein Würfel von vorhin. Möchtest du den Würfel weiter anmalen?',
  myCubeDone: 'Juhu! Dein Würfel ist fertig. Das hast du toll gemacht!',
  askForCamera: 'Gleich geht es los. Darf ich deine Kamera benutzen? Tippe auf „Zulassen“.',
  chooseSide: 'Welche Seite möchtest du neu fotografieren? Tippe auf die Seite.',
  noCamera:
    'Ich kann durch deine Kamera nichts sehen. Frage einen Erwachsenen. Oder male den Würfel einfach selbst an.',
  paint: 'Suche dir unten eine Farbe aus. Dann tippe auf die Felder. Wische über den Würfel, um ihn zu drehen.',
  checkScan:
    'Sieht dein Würfel genauso aus? Drehe den Würfel und schaue alle Seiten an. Stimmt ein Feld nicht? Dann male das Feld neu an.',
}

const SHOWN_MIDDLE: Record<Color, string> = {
  y: 'Zeige mir die gelbe Mitte.',
  w: 'Zeige mir die weiße Mitte.',
  g: 'Zeige mir die grüne Mitte.',
  o: 'Zeige mir die orange Mitte.',
  b: 'Zeige mir die blaue Mitte.',
  r: 'Zeige mir die rote Mitte.',
}
const HOLD_TEXTS: Record<(typeof FACES)[number], string> = {
  [F]: 'Halte deinen Würfel so: Die gelbe Mitte ist oben.',
  [R]: 'Gelb bleibt oben. Drehe den ganzen Würfel nach links.',
  [B]: 'Drehe den Würfel wieder nach links.',
  [L]: 'Noch einmal nach links.',
  [U]: 'Drehe weiter bis zu Grün. Dann kippe den Würfel nach vorne.',
  [D]: 'Kippe den Würfel jetzt zweimal nach hinten.',
}
/** How to show a side to the camera, with the color of its middle */
export const shotText = (face: (typeof FACES)[number], color: Color) => `${HOLD_TEXTS[face]} ${SHOWN_MIDDLE[color]}`

export const praiseText = (title: string) => `Super! Fertig: ${title}.`
export const nextText = (title: string) => `Als Nächstes kommt: ${title}.`

export function problemText(problem: Problem) {
  if (problem.kind === 'empty') {
    return 'Ein paar Felder sind noch grau. Male alle grauen Felder an.'
  }
  if (problem.kind === 'count') {
    const { color, count } = problem
    // Without the number, which the color's button shows, so that a few recordings are enough
    return `Zu ${count > 9 ? 'viele' : 'wenige'} Felder sind ${COLOR_NAMES[color].toLowerCase()}. Es müssen genau 9 sein. Schaue noch einmal nach.`
  }
  if (problem.kind === 'piece') {
    return 'Hier stimmt etwas nicht. Vergleiche die blinkenden Steine mit deinem Würfel.'
  }
  if (problem.stickers.length) {
    return 'Fast! Der blinkende Stein ist verdreht. Sieht dein Würfel auch so aus? Dann setze den Stein richtig ein oder lasse dir dabei helfen.'
  }
  return 'Fast! Vergleiche noch einmal alle Farben. Stimmen alle Farben? Dann ist ein Stein in deinem Würfel verdreht. Frage einen Erwachsenen, ob er den Stein herausnehmen und richtig einsetzen kann.'
}

/** What the raven of the picnic says when it is tapped */
export const RAVEN_TEXTS = [
  'Krah! Ich kann den Würfel auch lösen. Ich esse ihn einfach auf!',
  'Psst! Sag der Maus nicht, dass ich ihren Käse habe.',
  'Den Sturm habe ICH gemacht. Ich musste nur mal niesen!',
  'Krah! Das ist mein Käse! Na gut, du darfst mal riechen.',
  'Früher waren Würfel noch aus Käse. Das waren Zeiten!',
  'Wer tippt mich da an? Ich halte gerade Mittagsschlaf!',
  'Nicht so laut! Meine alten Federn brauchen Ruhe.',
  'Linksrum, rechtsrum. Mir wird vom Zuschauen ganz schwindelig!',
  'Äpfel sind gesund. Darum esse ich lieber den Käse.',
]
