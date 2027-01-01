The migration to Solid 2 is done. All views and the shell are Solid components, and `el()` and its helpers are deleted. Everything is uncommitted in `/workspace/.claude/worktrees/agent-a3290c07a839e31f9`.

`npm run check` passes. `npm run test:coverage` passes with exit code 0. It runs the unit tests and all 157 e2e tests, including the pixel comparison and `e2e/offline.spec.ts`. No picture was renewed. After that run I only changed one sentence in `AGENTS.md`. TypeScript 7.1.2 is the only TypeScript in `node_modules`.

## Structure and state (paths in `src/app/`)

**Shell**

- `main.tsx`: entry. It replaces the loading state of `index.html` with `<App>` and starts the service worker.
- `app.tsx`: bar, panel, stage, and the signal of the current route. On `hashchange` it silences sound, resets the cube, switches the view, then sets the focus.
- `routes.tsx`: which address opens which view, plus `go()`.
- `context.ts` (was `view.ts`): `ShellContext` gives views the cube, panel, stage, `go`, `quiet` and `celebrate`.

**Shared parts**

- `ui.tsx`: `Icon`, `Star`, `Button`, `LinkButton`, `Speech`.
- `pictures.tsx`, `trick-card.tsx`: declarative pictures and strips.
- `raven.tsx`, `confetti.tsx`: each has a small `create…` function for its state and a component. The state is created in `App`, because both outlive a view change.
- `focus.ts`: `keepFocus()` moves the focus on when an update removes or disables the focused button, with the same priority as before (same name, main button, first button).
- `calm.ts`: the media query, so that `cube-view.ts` does not import components.

**Turning the cube**

- `game.tsx`: `createGame()` holds guide, history, praise, tip and card as signals. `GameView` shows them.
- `practice.ts`: `createPractice()` holds the number of moves done.

**Views (`views/*.tsx`)**

- State is local to the view.
- `MyCube` has one signal with a union of its parts. The pages of a station start fresh on every visit.

The cube on the canvas stays imperative. Views tell it what to show in effects.

**Small changes elsewhere**

- `live-camera.ts` gets its video element from the component.
- `cube-view.ts` and `update.ts` only have changed imports or types.
- `env.d.ts` knows `*.svg`.
- `index.html` only keeps a short loading state, which repeats the bar and the tree.
- In `src/app.css` only a comment changed.

**Tooling and docs**

- Changed: `vite.config.ts` (plugin), `tsconfig.app.json` (JSX), `scripts/coverage.ts` (measures `.tsx`).
- `README.md`, `AGENTS.md` and `docs/testing.md` are corrected. `AGENTS.md` also has a few new lines on Solid 2 pitfalls.

## Tests

- **Changed:** `e2e/support/deployment.ts`, one line. It replaces the app title in the source by file name, and the title moved from `main.ts` to `routes.tsx`. No spec changed.
- **Added:** `e2e/scenery.spec.ts`, "the confetti also falls over the next view, and is gone after some seconds" (0.55 s). The confetti is now state of the shell, and nothing tested its removal.

## Packages

Only the three you named, pinned: `solid-js` and `@solidjs/web` 2.0.6 as `dependencies`, `@solidjs/vite-plugin` 3.0.1 as dev dependency. No texts were recorded again.

## Coverage (minimums unchanged)

|           | Statements | Branches | Functions | Lines   |
| --------- | ---------- | -------- | --------- | ------- |
| All files | 99.14 %    | 96.12 %  | 99.49 %   | 98.30 % |

Every file is above its own minimum.

## Speed

|                                                                        | Before                | After                 |
| ---------------------------------------------------------------------- | --------------------- | --------------------- |
| JavaScript bundle                                                      | 110 kB (39.8 kB gzip) | 165 kB (58.4 kB gzip) |
| Start page visible, CPU slowed 4x                                      | about 98 ms           | about 136 ms          |
| Open sheet, "Mein Würfel", "Über die App" or start page, CPU slowed 4x | 2.4 to 19.5 ms        | 2.8 to 20.9 ms        |
| Toggle the trick card, CPU slowed 4x                                   | about 15.5 ms         | about 8.7 ms          |
| `npm run build`                                                        | 0.34 s                | 0.38 s                |

- The later start is probably the cost of loading the Solid runtime. I propose no fix, because it is about 10 ms without the slowdown.
- I got no usable times for opening "Lernen" and "Spielen".
- One full e2e run took 30 s. I have no run of the old code on this machine to compare it with.

## What Solid made easier

- Buttons and pictures stay in place while a game goes on, so most of the redrawing and focus repair is gone.
- Marks, wrong pieces and color counts while painting are derived from a few signals.
- A `Portal` puts the camera picture into the stage.

## Workarounds

- **Delayed signals:** a written signal keeps its old value until the next flush. One swipe can turn the cube twice, so `createGame` and `createPractice` call `flush()` after each move. Handlers that set the focus do the same.
- **Blurred text:** Chromium draws the text of kept toolbar buttons slightly off once the panel starts to scroll, which broke `docs/wide.png`. The toolbar is therefore built anew when the trick card opens or closes.
- **Repeated animations:** the flash and the shaking need a small imperative `replay()`, because the buttons are no longer new.
- **Warnings only in the dev server:** Solid reports misused signals only there. I clicked through the views there, fixed what it reported, and a second run was clean. One real mistake showed up only there: an effect that returned the result of `scrollIntoView()`.

## What differs from before

- **Errors:** in the dev build, an uncaught error inside an effect stops all further updates. Production probably does the same, but I did not test it. Before, only that one action failed. No such error is known.
- **Kept elements:** screen readers may announce less, because fewer elements are replaced.
- **Loading state:** the canvas and the raven only appear once the app has started.

There are no open questions.
