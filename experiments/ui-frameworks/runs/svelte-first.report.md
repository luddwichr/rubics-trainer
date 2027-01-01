The user interface now runs on Svelte 5. `el()`, `ui.ts` and all old views are deleted. Changes are uncommitted in `/workspace/.claude/worktrees/agent-a3ffecbe12b1bd605`.

**Checks**

- `npm run check`: 210 unit tests pass.
- `npm run test:coverage` exits 0, with all 158 e2e tests. After that I only merged two comments in `Station.svelte` and ran `check` and the build again.
- The pictures in `docs/` match without being renewed. `src/app.css` is unchanged, and no texts or recordings changed.
- I compared the old and new build in Chromium through 14 flows by keyboard, including a browser that cannot draw the cube. After whitespace and a few technical attributes were normalised, DOM, focus, title and scroll position were the same.
- The dev server showed no messages from the app in any plain view, the camera or painting.

**Structure and state (`src/app/`)**

- `main.ts` replaces the loading page from `index.html` and mounts `App.svelte`. That component holds the bar, panel and stage, and shows the view of the address.
- Plain modules:
  - `routes.ts`, `navigation.ts` and `stations.ts` for addresses
  - `focus.ts`, an attachment that keeps the keyboard focus
  - `icons.ts`, `tricks.ts` and `calm.ts`
- State shared by several components is in small rune classes or modules:
  - `game.svelte.ts` and `practice.svelte.ts`
  - `raven.svelte.ts` and `confetti.svelte.ts`
  - `app.svelte.ts`: a typed context with the cube, the panel and the layer over the cube
- `components/` holds 15 shared parts, such as `Button`, `Speech`, `GamePanel` and `MoveStrip`.
- `views/` holds one component per view, with subfolders for `about`, `cheatsheet`, `station` and `my-cube`. All other state is local to its component.
- Changed elsewhere in `src/`:
  - `live-camera.ts` gets its video element from the component.
  - `cube-view.ts` and `update.ts` only changed imports and types.
  - `env.d.ts` declares SVG imports.
- Tools:
  - `vite.config.ts` has the Svelte plugin.
  - `tsconfig.app.json` and the script `typecheck` use the content mapper. I checked that it reports wrong props in markup.
  - `scripts/coverage.ts` also measures `.svelte` files; its minimums are unchanged.
  - oxfmt and oxlint handle `.svelte` without changes.
- `README.md`, `AGENTS.md` and `docs/testing.md` are corrected.

**Packages**

- Only the three you named, pinned exactly. TypeScript 7.1.2 is the only TypeScript in `node_modules`.

**Tests**

- Changed: `e2e/support/deployment.ts` renames the app for the update tests. It only looked into `main.ts`, where the title no longer is, so it now covers all modules in `src/app/`. What the tests expect is the same.
- Extended: "takes no photo while the system mutes the camera" also checks that the grid keeps the last colors.
- New in e2e: the confetti goes away by itself, and "Noch einmal" tries the camera again. Neither was covered.
- New unit test: `tests/routes.test.ts`.

**Coverage**

| Statements | Branches | Functions | Lines   |
| ---------- | -------- | --------- | ------- |
| 99.29 %    | 95.61 %  | 99.73 %   | 98.38 % |

All minimums per file are met. Svelte compiles `{value}` between other text to `value ?? ""`, which counts as a branch that never runs. I wrote a few texts as whole strings for that reason, one of them (the list of keys in `About.svelte`) only for coverage.

**Size and speed**

|                                        | Before                | After                                       |
| -------------------------------------- | --------------------- | ------------------------------------------- |
| Code in `src/app`, without `clips.ts`  | 5874 lines            | 6188 lines                                  |
| JavaScript                             | 110 KB (39.8 KB gzip) | 183 KB (65.9 KB gzip)                       |
| Start, CPU throttled 4x                | 93–101 ms             | 103–118 ms                                  |
| Opening "Merkzettel", CPU throttled 4x | 42–44 ms              | 76–84 ms                                    |
| Whole e2e suite                        | 29.0 s (156 tests)    | 30.0 s (156 tests, before the two new ones) |
| `npm run build`                        | 0.35 s                | 0.65 s                                      |

- "Merkzettel" takes about twice as long to open, roughly 10 ms more without throttling. The time is spread over the framework, because the view has many small SVG parts.
- If that matters on slow phones, the squares of a move picture could be drawn as one path. I left it, because it changes the markup and a test helper that measures the squares.

**Easier than before**

- Most of the redrawing by hand and its focus handling is gone.
- "Mein Würfel" is now one typed state with a component per part.
- The marks while painting are derived from the state.
- Key listeners and the camera clean up after themselves.

**Workarounds**

- `focus.ts` watches the DOM, because Svelte has no hook for a focused control that disappears.
- The camera picture belongs to the panel's component but lies over the cube, so it is passed up as a snippet.
- The toolbar of a game is created anew when the card opens or closes. Otherwise Chromium draws its labels up to a pixel off, and `docs/wide.png` fails.
- "Fertig" is created anew after each refusal, so that it shakes every time.
- One Svelte accessibility warning is silenced for the canvas, which has the role "img" as before.
- `index.html` repeats the frame of the page for the loading screen, now without the back button and the canvas.

**Behaviour that differs slightly**

- Buttons and texts that do not change now stay in the page instead of being replaced. Screen readers may announce less because of that. I could not test one.
- When an example on "Merkzettel" opens while another is open, only the new one scrolls into sight. Before, the old one scrolled first.

**Open**

- Nothing from the brief is missing, and there are no open questions.
- The dev container does not install the Svelte extension for VS Code. I left that out, because it was not in the brief.
