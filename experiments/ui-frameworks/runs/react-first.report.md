The user interface now runs on React, and the old view code including `el()` is deleted. The full e2e suite, `npm run check`, `npm run build` and `npm run test:coverage` pass. One criterion needs a decision: the app starts measurably slower (see Speed).

Folder: `/workspace/.claude/worktrees/agent-a64d92a7e44b4a55e` (uncommitted; some renames are staged through `git mv`)

## Structure and state

All paths are below `src/app/`.

- **Start:** `main.tsx` starts `app.tsx`, which holds the shell and the state that outlives a view: address, cube, raven sentence and confetti. Each address gets a freshly mounted view.
- **Context:** `app-context.ts` gives views `cube`, `panel`, `stage`, `go`, `quiet` and `celebrate`.
- **Routing:** `routes.tsx` is the table of views, `navigation.ts` has `go`, and `stations.ts` has the station helpers.
- **`components/`:** buttons, icons, speech, pictures, trick card, raven, confetti, cube canvas, game panel and `focus-guard.tsx`.
- **`hooks/`:** `use-cube.ts`, `use-practice.ts` and `use-game.ts` connect views with the cube, which stays imperative.
- **`views/`:** each view keeps its own state. `journey` is now split into `journey`, `station` and `exercise`.
- **`my-cube/`:** `scan.tsx` and `paint.tsx` belong to `views/my-cube.tsx`.
- **`game.ts`:** now pure logic with immutable state and no page access.
- **Small changes to modules that stay:**
  - `CubeView.turn` takes a duration.
  - `LiveCamera` gets its video element passed in.
  - `calm` moved to `calm.ts`.

Other files:

- `index.html` has a static loading skeleton inside `#app`, and `app.css` got one rule (`display: contents`).
- `vite.config.ts`, `tsconfig.app.json` and `scripts/coverage.ts` handle TSX.
- `oxlint.config.ts` uses the React rules, including the hook rules. `react/immutability` is off because the cube is changed on purpose. `react/rules-of-hooks` is off for `e2e/`, where `use` belongs to Playwright.
- `README.md` and `AGENTS.md` are corrected. `docs/testing.md` needed no change.

## Packages

- `react` and `react-dom` 19.3.1, `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `@vitejs/plugin-react` 6.4.0, all pinned.
- Nothing beyond the brief. TypeScript 7.1.2 is the only one installed.

## Tests

Changed:

- **`e2e/support/deployment.ts`:** the title that it replaces is now in `routes.tsx` instead of `main.ts`.
- **`e2e/scenery.spec.ts`:** the limit of raven taps is 200 instead of 100. React draws random numbers when it loads, which shifts the fake random sequence. A simulation needs up to 144 taps to hear every sentence.

Added:

- **`tests/game.test.ts`:** 10 unit tests for the new game logic.
- **`e2e/my-cube.spec.ts`:** "Fertig" keeps the keyboard focus after it refuses a cube, because React replaces that button there.
- **`e2e/play.spec.ts`:** the confetti outlives its view and goes away by itself.

All pictures in `docs/` match without being renewed. No texts were recorded again.

I also ran the suite once against a development build with StrictMode, without the service worker tests. React gave no warnings. Three camera tests failed there because they count camera starts, and StrictMode starts effects twice.

## Coverage

|          | Statements | Branches | Functions | Lines   |
| -------- | ---------- | -------- | --------- | ------- |
| Measured | 99.18 %    | 96.16 %  | 99.39 %   | 98.54 % |
| Minimum  | 98 %       | 94 %     | 97 %      | 97 %    |

All minimums per file are met and none was changed.

## Speed

Medians of 15 runs, repeated twice, unthrottled and with a 4x slower CPU:

|                           | Before | After  |
| ------------------------- | ------ | ------ |
| Start, unthrottled        | 34 ms  | 55 ms  |
| Start, 4x slower CPU      | 105 ms | 176 ms |
| Open the sheet, 4x slower | 46 ms  | 56 ms  |
| Open a lesson, 4x slower  | 23 ms  | 29 ms  |
| Open the card, 4x slower  | 8.7 ms | 10 ms  |
| JavaScript, gzip          | 40 kB  | 108 kB |

- The slower start most likely comes from loading React itself. I did not profile it.
- Splitting off rarely used views would save little, so I propose to accept it.
- The build stays at about 0.5 s and the e2e suite at about 32 s.

## Easier with React

- Most buttons keep their focus without extra code.
- A new `key` resets a page, a trial or a part completely.
- The game logic became testable without a page.
- Wrong pieces, marks and counts while painting are derived from state.

## Workarounds

- **Rapid turns:** the cube can report several moves in a row, and a tap can follow a turn at once. `flushSync` updates the page immediately there.
- **Lost focus:** `FocusGuard` is a class component, because hooks cannot look at the page right before a change.
- **Card in "Spielen":** the toolbar is recreated when the card opens. Otherwise Chromium draws its texts slightly shifted, and `wide.png` does not match.
- **`scrollIntoView`:** it returns a value in the Chromium of the tests, which React took for a cleanup function and crashed. Effects around it need braces.

## Slight differences in behaviour

- When the user opens another example on the sheet, the page scrolls straight to it. Before, it first scrolled to the one that closed.
- A second photo within 0.35 s does not restart the flash.

## Open points

- **Unstable test that already existed:** "offers a new version on the start page ..." failed once in nine coverage runs. I did not capture the message of that failure. The original code fails the same test under load (20 of 60 with 12 workers), because a recording is still loading when the page reloads. I left it alone. Proposed fix: allow this one message, as the test after it already does for its own.
- **Not tested:** real phones, and browsers other than Chromium.
