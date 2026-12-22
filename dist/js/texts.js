// All words of the helper mouse for moves, steps and problems, and of the raven. Short sentences, words that children know.
// After a change here or in lessons.js, "npm run tts" records what is new.

export const MOVE_TEXTS = {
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

export const COLOR_NAMES = { y: 'Gelb', w: 'Weiß', g: 'Grün', o: 'Orange', b: 'Blau', r: 'Rot' }

export const TRICK_NAMES = {
  lift: 'Der Fahrstuhl',
  slideRight: 'Die Rutsche nach rechts',
  slideLeft: 'Die Rutsche nach links',
  door: 'Die Haustür',
  carousel: 'Das Karussell',
  swap: 'Bäumchen, wechsle dich',
}

/** What the mouse says for each step of the solver. */
export const STEP_TEXTS = {
  yellowTop: 'Halte den Würfel so: Die gelbe Mitte ist oben.',

  holdPetal:
    'Die blinkende Kante ist ein Blatt für unsere Blume. Dreh den ganzen Würfel, damit du gut an sie herankommst.',
  petalMiddle: 'Das Blatt steckt im mittleren Stock. Dreh es nach oben zur gelben Mitte.',
  petalBottom: 'Das Blatt liegt ganz unten. Hol es nach oben zur gelben Mitte.',
  petalSide: 'Hier zeigt das Weiß zur Seite. Dreh das Blatt erst in den mittleren Stock und dann nach oben.',

  crossHold: 'Dreh den ganzen Würfel. Vorne kommt jetzt eine neue Seite dran.',
  crossMatch: 'Dreh oben, bis das Blatt vorne zur Mitte passt. Beide Farben sind dann gleich.',
  crossDown: 'Passt! Dreh vorne zweimal. Dann ist das Blatt unten.',

  cornerHold: 'Die blinkende Ecke soll nach unten. Dreh den ganzen Würfel, bis ihr Platz vorne rechts ist.',
  cornerAbove: 'Dreh oben, bis die Ecke genau über ihrem Platz ist.',
  cornerLift: 'Jetzt fährt der Fahrstuhl: hoch, nach links, runter, nach rechts.',
  cornerLiftAgain: 'Die Ecke sitzt noch nicht richtig. Fahr noch einmal Fahrstuhl.',
  cornerStuckHold: 'Diese Ecke sitzt unten falsch. Dreh den ganzen Würfel, bis sie vorne rechts ist.',
  cornerStuck: 'Hol die Ecke mit dem Fahrstuhl nach oben.',

  edgeHold: 'Die blinkende Kante hat kein Gelb. Sie gehört in den mittleren Stock. Dreh zuerst den ganzen Würfel.',
  edgeMatch: 'Dreh oben, bis die Kante vorne zur Mitte passt.',
  slideRight: 'Schau von oben auf die Kante. Diese Farbe gehört nach rechts. Also rutscht die Kante nach rechts.',
  slideLeft: 'Schau von oben auf die Kante. Diese Farbe gehört nach links. Also rutscht die Kante nach links.',
  edgeStuckHold: 'Diese Kante sitzt falsch. Dreh den ganzen Würfel, bis sie vorne rechts ist.',
  edgeStuck: 'Mach die Rutsche nach rechts. Dann kommt die Kante wieder nach oben.',

  doorDot: 'Oben siehst du nur einen gelben Punkt. Mach die Haustür. Dann wird ein Haken daraus.',
  hookTurn: 'Oben siehst du einen gelben Haken. Dreh oben, bis er nach hinten und nach links zeigt.',
  doorHook: 'Der Haken liegt richtig. Mach jetzt die Haustür.',
  barTurn: 'Oben siehst du einen gelben Strich. Dreh oben, bis er quer liegt.',
  doorBar: 'Der Strich liegt quer. Mach die Haustür. Dann hast du das gelbe Kreuz!',

  carouselMatch: 'Dreh oben, bis zwei Kanten zu ihren Seiten passen.',
  carouselHold: 'Dreh den ganzen Würfel. Eine passende Kante kommt nach hinten, die andere nach rechts.',
  carousel: 'Jetzt fährt das Karussell. Danach passen alle vier Kanten zusammen.',
  carouselOpposite: 'Hier passen nie zwei Nachbarn. Lass das Karussell einmal fahren. Dann klappt es.',
  topFinish: 'Dreh oben, bis alle vier Kanten zu ihren Seiten passen.',

  swapNone: 'Keine Ecke ist an ihrem Platz. Mach den Trick einmal. Dann ist eine richtig.',
  swapHold: 'Die blinkende Ecke ist schon an ihrem Platz. Dreh den ganzen Würfel, bis sie vorne rechts ist.',
  swap: 'Die blinkende Ecke bleibt da. Die drei anderen spielen „Bäumchen, wechsle dich“.',

  headstand: 'Stell den Würfel auf den Kopf. Gelb ist jetzt unten.',
  twistHold: 'Dreh den ganzen Würfel, bis eine verdrehte Ecke unten vorne rechts ist.',
  twistLift: 'Fahr Fahrstuhl, bis das Gelb der Ecke nach unten zeigt. Oben sieht es kurz wild aus. Das muss so sein!',
  twistLiftAgain: 'Noch eine Fahrt. Mach sie immer ganz zu Ende.',
  twistNext: 'Diese Ecke ist fertig. Dreh jetzt nur unten, bis die nächste verdrehte Ecke vorne rechts ist.',
  twistFinish: 'Alle Ecken sind fertig! Dreh unten, bis alles passt.',
}

/** What the mouse says around the lessons and steps */
export const SAY = {
  hello: 'Hallo, ich bin Pippa! Ein Sturm war da. Jetzt ist mein buntes Haus ganz durcheinander. Hilfst du mir?',
  cannotDraw: 'Dein Gerät kann den Würfel leider nicht zeichnen. Probier es mit einem anderen Browser.',

  journeyStart: 'Wir räumen Stück für Stück auf. Für jede Station bekommst du einen Stern.',
  journeyGoOn: 'Schön, dass du wieder da bist! Hier geht es weiter.',
  journeyDone: 'Du hast alle Sterne! Jetzt kannst du den Würfel ganz allein lösen.',
  yourTurn: 'Jetzt bist du dran!',
  starWon: 'Juhu, geschafft! Du bekommst einen Stern.',
  lastStarWon: 'Juhu! Das ganze Haus ist aufgeräumt. Du kannst den Zauberwürfel lösen!',

  slipped: 'Hoppla, das war ein anderer Zug. Schau auf den Pfeil.',
  lost: 'Hoppla, das war ein anderer Zug. Komm, wir drehen ihn zurück.',
  playDone: 'Juhu, du hast es geschafft! Das ganze Haus ist wieder aufgeräumt.',
  playTidy: 'Hier ist alles ordentlich. Tippe auf „Mischen“. Dann kommt der Sturm!',

  myCube: 'Ist dein echter Würfel durcheinander? Zeig ihn mir! Dann lösen wir ihn zusammen.',
  myCubeGoOn: 'Dein Würfel ist noch nicht fertig. Sieht er noch genauso aus? Dann machen wir weiter.',
  myCubeDone: 'Juhu! Dein Würfel ist fertig. Das hast du toll gemacht!',
  askForCamera: 'Gleich geht es los. Darf ich deine Kamera benutzen? Tippe auf „Zulassen“.',
  noCamera: 'Ich kann durch deine Kamera nichts sehen. Frag einen Erwachsenen. Oder mal den Würfel einfach selbst an.',
  paint: 'Such dir unten eine Farbe aus. Dann tippe auf die Felder. Wisch über den Würfel, um ihn zu drehen.',
  checkScan:
    'Sieht dein Würfel genauso aus? Dreh ihn und schau alle Seiten an. Stimmt ein Feld nicht? Dann mal es neu an.',
}

/** How to show each side to the camera, by the color of its middle */
export const SHOT_TEXTS = {
  g: 'Halte deinen Würfel so: Die gelbe Mitte ist oben. Zeig mir die grüne Mitte.',
  o: 'Gelb bleibt oben. Dreh den ganzen Würfel nach links. Zeig mir die orange Mitte.',
  b: 'Dreh ihn wieder nach links. Zeig mir die blaue Mitte.',
  r: 'Noch einmal nach links. Zeig mir die rote Mitte.',
  y: 'Dreh weiter bis zu Grün. Dann kipp den Würfel nach vorne. Zeig mir die gelbe Mitte.',
  w: 'Kipp ihn jetzt zweimal nach hinten. Zeig mir die weiße Mitte.',
}

export const praiseText = (title) => `Super! Fertig: ${title}.`
export const nextText = (title) => `Als Nächstes kommt: ${title}.`

export function problemText({ kind, color, count }) {
  if (kind === 'empty') {
    return 'Ein paar Felder sind noch grau. Mal sie alle an.'
  }
  if (kind === 'count') {
    // Without the number, which the color's button shows, so that a few recordings are enough
    return `Zu ${count > 9 ? 'viele' : 'wenige'} Felder sind ${COLOR_NAMES[color].toLowerCase()}. Es müssen genau 9 sein. Schau noch einmal nach.`
  }
  if (kind === 'piece') {
    return 'Hier stimmt etwas nicht. So einen Stein gibt es gar nicht. Vergleiche noch einmal alle Seiten mit deinem Würfel.'
  }
  return 'Fast! Vergleiche noch einmal alle Farben. Stimmen sie alle? Dann ist ein Stein in deinem Würfel verdreht. Frag einen Erwachsenen, ob er ihn herausnehmen und richtig einsetzen kann.'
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
