The user interface now runs on Angular 22.3.4 (zoneless, signals, compiled by `@oxc-angular/vite` 0.0.48), and `el()`, the old views and all their helpers are deleted. My last full e2e run passed (159 tests, 49 s inside the coverage run), and so did `npm run test:coverage`. All pictures in `docs/` match without being renewed. One criterion is borderline: the app starts and opens views slower than before, see "Speed".

Folder: `/workspace/.claude/worktrees/agent-ad653c7705c9930ea`, uncommitted.

## Components and state

All paths are under `src/app/`.

- **`main.ts`, `app.ts`:** `App` is mounted on `body` and holds the bar, the current view, the stage and the confetti, so the markup stays almost the same as before.
- **`navigation.ts`, `pages.ts`:** a service holds the current page as a signal and contains `go()`. `pages.ts` connects hash addresses with views.
- **`stage.ts`:** a service that holds the `CubeView`, a thin directive on the canvas, and `*appOnStage`, with which the camera view shows its picture in front of the cube.
- **`components/`:**
  - Shared parts: button, icon, star, speech bubble, pictures, trick card, raven, confetti, and `Game` for play, exercise and solving.
  - Small directives: `Panel`, `KeepFocus`, `Keyed` (builds a part anew) and `Replay` (restarts an animation).
- **`views/`:** one component per address. `views/my-cube/` has `MyCube` with a signal for its current part, plus `Scan`, `Paint` and `SolveTogether`.
- **State:** it lives in signals of the component that owns it. Only navigation, stage, raven and confetti are services. `store.ts` stays plain.
- **Cube:** views tell it what to show directly, not in an effect. An effect could leave the old arrow on screen for one frame.
- **Logic modules:**
  - `pictures.ts` now only computes shapes.
  - `practice.ts` uses signals.
  - `live-camera.ts` gets its video element passed in.
  - `calm.ts`, `keys.ts` and `stations.ts` were split out of deleted files.

## Other files

- **`src/app.css`:** one new rule, `.view { display: contents }`, for components that wrap a panel.
- **`src/index.html`:** the loading page no longer holds the hidden back link and the canvas.
- **`oxlint.config.ts`:** `no-extraneous-class` now allows classes with a decorator, because some directives only have a constructor.
- **`vite.config.ts`:** the Angular plugin, and a coverage-only step described under "Coverage".
- **`scripts/coverage.ts`:** the exception for the deleted `view.ts` is gone.
- **`README.md`, `AGENTS.md`, `docs/testing.md`:** corrected. `AGENTS.md` also got new rules: template types are unchecked, where components belong, and TypeScript 7 stays the only one.

## Packages

Only the ones you named, with `rxjs` 7.8.2. TypeScript 7.1.2 is the only TypeScript in `node_modules`.

## Tests

No existing spec or page object changed.

- **Changed:** `e2e/support/deployment.ts` replaces the app title in `pages.ts` instead of `main.ts`, because the title moved there.
- **Added in `e2e/play.spec.ts`:**
  - The confetti goes away by itself.
  - The keyboard focus moves to "Tipp" when "Zug zurück" becomes disabled, but does not return once the user has left the panel.
- **Added in `e2e/reading-aloud.spec.ts`:** "Weiter" does not call for a tap when the reading that ends belongs to the page before.

No texts were recorded again.

## Coverage

Statements 99.01 %, branches 95.79 %, functions 99.73 %, lines 98.56 %. All minimums hold, also per file, and none was lowered.

**Please check this one:** the compiler adds a debug name to every signal, behind a condition that is false in every build. These branches are not in the source and pushed several small files below the minimum per file. `blankDebugNames` in `vite.config.ts` replaces them with spaces, only in the coverage build.

## Speed

Median of 9 runs in each of two rounds, local server, processor slowed down 6 times:

|                               | before                 | now                    |
| ----------------------------- | ---------------------- | ---------------------- |
| Start until the menu is there | 159 to 169 ms          | 204 to 219 ms          |
| Open "Merkzettel"             | 71 to 74 ms            | 131 ms                 |
| Open an exercise              | 39 to 41 ms            | 54 to 55 ms            |
| JavaScript                    | 110 KB (40 KB gzipped) | 308 KB (99 KB gzipped) |
| `vite build` (one run each)   | 0.47 s                 | 0.61 s                 |

- The start numbers leave out the download of the extra 59 KB. After the first visit the service worker has the files stored.
- I think most of the extra size and start time is the framework itself, but I did not profile it. Opening "Merkzettel" could get faster by building stations later, but that would affect printing, so I left it.
- The full e2e suite takes 32 s alone, about the same as the 33 s the coordinator measured for `main`.

The source in `src/app` without `clips.ts` grew from 5874 to 6709 lines.

## What Angular made easier

- Buttons stay in the page when only their state changes.
- Listeners, timers and the camera are cleaned up with their component.
- `MyCube` is easier to follow as a list of parts.

## Workarounds

- **Quick taps:** Angular waits a moment before it renders, so a fast second tap could hit a button that is about to go away. Seven e2e tests failed in that run, most of them for this reason. `renderAfterInput` in `main.ts` now renders right after each click, key, change and address change.
- **Focus:** it still needs its own directive (`KeepFocus`), because Angular does not handle focus when a button disappears or is disabled.
- **Toolbar in "Spielen":** it is rebuilt when the card opens or closes. Otherwise Chromium keeps the button labels one pixel off, which failed `wide.png`.
- **Button labels:** they are an input (`label="Dreh!"`), because oxfmt puts line breaks around text inside a button. That adds spaces to the text, which the tests compare exactly.

## Differences in behaviour

- A tap on "Mischen" while a solved cube is still turning is ignored completely. Before, it already counted as mixed, so solving that single turn brought the big praise and confetti.
- After turns by swipe or animation, the panel updates a moment later than the cube, usually within one frame.

I know of no others. I ran the main views in the dev server, including the camera with a fake device, and saw no Angular warning or error in the console.

## Open points

- The entry "SolidJS for the views" in `BACKLOG.md` is out of date, since it speaks of `ui.ts` and the old views. It was not in scope, so I left it.
- Nothing checks the types in templates. A wrong input name or type only shows up in an e2e test or in the browser.
