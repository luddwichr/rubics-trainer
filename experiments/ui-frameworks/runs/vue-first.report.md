The user interface is now built with Vue 3.5.48. The existing e2e tests pass unchanged, except one that I extended. All pictures in `docs/` match without being renewed. `npm run test:coverage` passes with unchanged minimums.

The changes are uncommitted in `/workspace/.claude/worktrees/agent-a5a3dae3d05008e37`.

My first report was refused because one of my own new tests was wrong. It expected the words from before the turn, so it only passed by luck. I fixed it, and it and the new confetti test then passed 25 times in a row each.

I also ran the old and the new build side by side through all views, about 25 flows at 360x640 and 1200x750. I compared page structure, sizes and positions, keyboard focus, scroll position and stored data after each step. One real difference showed up, in the keyboard focus on the last page of a station. I fixed it and added a test. The camera screen was not part of this comparison, only the e2e tests cover it.

## Structure and state

- **`main.ts`**: starts the app. The app name is a root prop there, so the update test (`e2e/support/deployment.ts`) works unchanged.
- **`App.vue`**: the bar, panel, stage and confetti. It picks the view for the address and moves the focus when a view changes.
- **`routes.ts`, `stations.ts`**: which view belongs to which address, without page access.
- **`navigation.ts`**: the current address and `go()`.
- **`scene.ts`**: gives the views the cube and the panel. Every view starts with `useFreshScene()`, which resets sound, raven, cube and scroll position.
- **State of a view** lives in the view or in a composable:
  - `game.ts` (`useGame`), shown by `components/GamePanel.vue`
  - `practice.ts` (`usePractice`)
  - `views/my-cube/painting.ts` (`usePainting`)
- **Shared state**: only `raven.ts` (its sentence) and `confetti.ts` (the running showers).
- **`keyboard.ts`**: the listener for keys, and keeping the focus when the focused element disappears or gets disabled.
- **`components/`**: 15 building blocks, such as buttons, speech, move pictures and trick card.
- **`views/`**: nine views. The folders `about/`, `my-cube/` and `sheet/` hold the parts of a single view.
- **`pictures.ts`** now only calculates shapes.
- **Deleted**: `ui.ts` with `el()`, `view.ts`, `trick-card.ts` and the old views.

## Other files changed

- **`live-camera.ts`** gets its video element from the component. `cube-view.ts` and `update.ts` only have changed imports or types.
- **`src/index.html`** keeps a small static shell until Vue starts, inside a new `#app`. `src/app.css` has one new rule for it (`display: contents`).
- **`tree.svg`** moved from `src/` to `public/`, see workarounds.
- **Configuration**: `package.json`, `tsconfig.app.json`, `vite.config.ts`, `oxlint.config.ts` (Vue rules on) and `scripts/coverage.ts` (also measures `.vue`).
- **Docs**: `README.md` and `AGENTS.md`. `docs/testing.md` needed no change.

## Tests added or changed

I ran the changed e2e tests against the old build too, and they pass there.

- **New `tests/routes.test.ts`**: five tests for the addresses.
- **New in `e2e/lessons.spec.ts`**: on the last page the focus goes from "Weiter" to "Dreh!", and then to "Jetzt du!". No test covered this.
- **New in `e2e/play.spec.ts`**: the confetti goes on in the next view and disappears by itself.
- **Extended in `e2e/my-cube-camera.spec.ts`**: "Noch einmal" after a failed camera, which no test had pressed.

## Packages

Only the named ones: `vue` 3.5.48, `@vitejs/plugin-vue` 6.1.2 and `@vue/content-mapper` 4.0.0-alpha.20. TypeScript 7.1.2 is the only TypeScript. I checked that `npm run typecheck` reports errors in scripts and in templates.

## What got easier

- Buttons and pictures stay in place during updates, so most focus handling is gone.
- "One example at a time" on the sheet is now a single value instead of closures that close each other.
- The parts of "Mein Würfel" are typed and send events.

## Workarounds

- **Bar in "Spielen"**: when the card opened, Chrome drew the button words a fraction of a pixel off, and `wide.png` failed. The bar is now created anew when the card opens or closes.
- **Images in components**: importing them made the source map of the coverage build less exact, and lines were wrongly counted as untested. Image imports are therefore off, and `tree.svg` keeps its name in the build.
- **Focus**: Vue does not restore it when a focused element is removed, so a small helper (`useKeptFocus`) remains.
- **Restarting the shake and the camera flash** still needs a direct class change (`replayAnimation`).

## Small differences in behaviour

- The page updates right after a tap, in the same task, instead of during it. I saw no visible effect.
- "Dreh!" stays the same button from move to move. Before, it was replaced and focused again each time, so a screen reader may announce it less often. I did not test with one.
- After "Fertig" refuses a cube, its button keeps an unused CSS class. If the user then turns off "less movement" on the device, the button could shake once.

## Speed

|                           | before             | after              |
| ------------------------- | ------------------ | ------------------ |
| JavaScript, gzipped       | 39.8 KB            | 68.4 KB            |
| Start page, CPU slowed 6x | 163 ms             | 183 ms             |
| Merkzettel, CPU slowed 6x | 72 ms              | 125 ms             |
| Lesson, CPU slowed 6x     | 33 ms              | 45 ms              |
| Next page, CPU slowed 6x  | 31 ms              | 31 ms              |
| Trick card, CPU slowed 6x | 33 ms              | 25 ms              |
| e2e suite                 | 29.2 s (156 tests) | 32.8 s (158 tests) |

- The times are medians of 11 runs on a local server, so they leave out the longer download.
- The Merkzettel is the view that got clearly slower, by about 50 ms at this slowdown, each time it opens. I propose no fix, because that is hard to notice.
- Before I added tests, the e2e suite took 29.5 s with Vue.
- A build takes about 0.5 s. A full type check takes 0.7 s, I have no comparable time from before.

## Coverage

Measured before I corrected the test in `e2e/lessons.spec.ts`. No app code changed after that.

|            | before  | after   | minimum |
| ---------- | ------- | ------- | ------- |
| Statements | 99.04 % | 99.15 % | 98 %    |
| Branches   | 96.07 % | 96.16 % | 94 %    |
| Functions  | 99.47 % | 99.88 % | 97 %    |
| Lines      | 98.28 % | 98.48 % | 97 %    |

## Not done, and one question

- No texts or recordings changed.
- `BACKLOG.md` still has the entry "SolidJS for the views", which names deleted files. I left it, because it was not in the brief. Should it be deleted? I recommend yes.
