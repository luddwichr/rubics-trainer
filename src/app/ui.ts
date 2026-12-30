// Small building blocks of the page.

import { COLORS } from './cube.ts'
import { readOut, speak } from './speech.ts'

/** Whether the user's device asks for less movement */
export const calm = matchMedia('(prefers-reduced-motion: reduce)')

const SVG = 'http://www.w3.org/2000/svg'

/** False and undefined add nothing, so a condition can stand right in front of a child or a value. */
export type Child = Node | string | false | undefined | Child[]
type Value = string | number | boolean | undefined
type Listener = () => void
/** Attributes, and listeners with names like "onclick" */
interface Props {
  [listener: `on${string}`]: Listener
  [attribute: string]: Value | Listener
}

function append(node: Element, children: Child[]) {
  for (const child of children) {
    if (Array.isArray(child)) {
      append(node, child)
    } else if (child !== undefined && child !== false) {
      node.append(child)
    }
  }
}

function fill<T extends Element>(node: T, props: Props, children: Child[]) {
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') {
      node.addEventListener(name.slice(2), value)
    } else if (value !== false && value !== undefined) {
      node.setAttribute(name, value === true ? '' : String(value))
    }
  }
  append(node, children)
  return node
}
export const el = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, props: Props, ...children: Child[]) =>
  fill(document.createElement(tag), props, children)
export const svg = <Tag extends keyof SVGElementTagNameMap>(tag: Tag, props: Props, ...children: Child[]) =>
  fill(document.createElementNS(SVG, tag), props, children)

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  speaker: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  mix: 'M3 7h3.5c5 0 6 10 11 10H21M18 14l3 3-3 3M3 17h3.5c1.8 0 3-1.2 4-2.8M13.5 9.8c1-1.6 2.2-2.8 4-2.8H21M18 4l3 3-3 3',
  bulb: 'M9 18h6M10 21h4M8.5 15c-2-1.4-3-3.3-3-5.4a6.5 6.5 0 0 1 13 0c0 2.1-1 4-3 5.4z',
  flip: 'M7 20V5M3.5 8.5L7 5l3.5 3.5M17 4v15M13.5 15.5L17 19l3.5-3.5',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z',
  brush: 'M20 4L10.5 13.5M9 13c-2.5 0-4 1.5-4 4 0 1.5-1 2.5-2 3 3.5 1 8.5.5 8.5-4A3 3 0 0 0 9 13z',
  check: 'M5 12.5l4.5 4.5L19 7',
  again: 'M4.5 12a7.5 7.5 0 1 0 2.5-5.6M4.5 4v4.5H9',
  turn: 'M19.5 12a7.5 7.5 0 1 1-2.5-5.6M19.5 3.5V8H15',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  question: 'M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.300M12 18.500h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5h.01',
  print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z',
  gear: 'M10.5 3h3l.5 2.4 1.7 1 2.3-.8 1.5 2.6-1.8 1.6v4.4l1.8 1.6-1.5 2.6-2.3-.8-1.7 1-.5 2.4h-3l-.5-2.4-1.7-1-2.3.8-1.5-2.6 1.8-1.6V9.8L4.5 8.2 6 5.6l2.3.8 1.7-1zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
}
export type IconName = keyof typeof ICONS
export const icon = (name: IconName) =>
  svg('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }))

export const star = (won: boolean, smiles: boolean) =>
  svg(
    'svg',
    {
      class: won ? 'star won' : 'star',
      viewBox: '0 0 24 24',
      role: 'img',
      'aria-label': smiles ? 'ohne Tipp geschafft' : won ? 'geschafft' : 'noch offen',
    },
    svg('path', { d: 'M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4-5.7-3.1-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z' }),
    smiles && svg('path', { class: 'smile', d: 'M9.6 11.4h.01M14.4 11.4h.01M9.2 14.2q2.8 2.8 5.6 0' }),
  )

type Kind = 'plain' | 'quiet' | 'main' | 'main call'

export function button(
  text: string,
  onclick: () => void,
  { kind = 'plain', iconName, disabled }: { kind?: Kind; iconName?: IconName; disabled?: boolean } = {},
) {
  return el(
    'button',
    { type: 'button', class: `button ${kind}`, onclick, disabled },
    iconName && icon(iconName),
    el('span', {}, text),
  )
}

/** A link that looks like a button */
export function linkButton(
  text: string,
  href: string,
  { kind = 'plain', iconName, ...props }: { kind?: Kind; iconName?: IconName; target?: string; rel?: string } = {},
) {
  return el('a', { href, class: `button ${kind}`, ...props }, iconName && icon(iconName), el('span', {}, text))
}

/** The rows of buttons: big ones below each other, or small ones around a main one that always stay in sight */
export const buttons = (...children: Child[]) => el('div', { class: 'buttons' }, children)
export const toolbar = (...children: Child[]) => el('div', { class: 'toolbar' }, children)

/** Data-name is for buttons whose label changes, like one with a count. */
const nameOf = (control: HTMLElement) =>
  control.dataset['name'] ?? control.getAttribute('aria-label') ?? control.textContent

/**
 * Draws a part of the page anew without losing the keyboard focus that was in it.
 * The focus goes to the button with the same name, or else to the main one.
 * Without a main one, it goes to the first.
 */
export function keepFocus(part: HTMLElement, draw: () => void) {
  const focused = document.activeElement
  const hadFocus = part.contains(focused)
  draw()
  if (!hadFocus || !(focused instanceof HTMLElement) || focused.isConnected) {
    return
  }
  const choices = [...part.querySelectorAll<HTMLButtonElement>('button:enabled')]
  const next =
    choices.find((choice) => nameOf(choice) === nameOf(focused)) ??
    choices.find((choice) => choice.classList.contains('main')) ??
    choices[0]
  next?.focus({ preventScroll: true })
}

/** Moves the keyboard focus to the main button, but only if it is already in this part of the page. */
export function focusMain(part: HTMLElement) {
  if (part.contains(document.activeElement)) {
    part.querySelector<HTMLElement>('.main')!.focus({ preventScroll: true })
  }
}

/**
 * The mouse says one text, or several after each other.
 * Each of them has its own recording.
 * What is new is read out right away, unless the settings say otherwise.
 * Calls onRead whenever the mouse has read to the end.
 */
export function speech(said: string | string[], onRead?: () => void) {
  const texts = [said].flat()
  readOut(texts, onRead)
  return el(
    'div',
    { class: 'speech' },
    el('img', { src: 'mouse.svg', alt: '', class: 'speaker' }),
    el(
      'div',
      { class: 'bubble' },
      el('p', {}, texts.join(' ')),
      el(
        'button',
        { type: 'button', class: 'aloud', 'aria-label': 'Vorlesen', onclick: () => speak(texts, onRead) },
        icon('speaker'),
      ),
    ),
  )
}

export function confetti() {
  if (calm.matches) {
    return
  }
  const pieces = Array.from({ length: 70 }, (_, i) => {
    const piece = el('i', { class: COLORS[i % COLORS.length]! })
    piece.style.left = `${Math.random() * 100}%`
    piece.style.animationDelay = `${Math.random() * 0.8}s`
    piece.style.animationDuration = `${2 + Math.random() * 1.6}s`
    return piece
  })
  const rain = el('div', { class: 'confetti', 'aria-hidden': 'true' }, pieces)
  document.body.append(rain)
  setTimeout(() => rain.remove(), 4600)
}
