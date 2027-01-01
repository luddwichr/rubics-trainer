The user interface now runs on Vue, and `el()`, its helpers and the old views are gone. No existing test was changed, the pictures in `docs/` match pixel by pixel, and the CSP is untouched.

The last full run (`npm run test:coverage`, 160 e2e and 209 unit tests) passed. After it I fixed one more bug, a missing scroll that the review found. Since then `npm run check` and the affected specs have passed. The hook now runs the whole suite on the final state. Nothing is committed.

## Structure and state

- **`App.vue`** holds the shell, the open route and the cube. `routes.ts` and `stations.ts` are plain logic, and `navigation.ts` handles the hash addresses.
- **`views/`** has one component per view. "Mein Würfel", the sheet and "Über die App" have their parts in a folder of their own.
- **`components/`** holds what several views share, such as buttons, speech bubble, pictures and `GamePanel`.
- **State** lives in the view that needs it. `useGame` and `usePractice` hold the turning logic.
- **Shared beyond a view:** only the raven's sentence and the falling confetti.
- **The cube and camera** stay imperative. `usePointer()` keeps the cube's arrow in line with the state.

## Tests

I only added tests. The new e2e tests also pass on the old build:

- The focus goes to the main button on the last page of a station.
- Copying the data a second time is announced again.
- Confetti goes on in the next view and then disappears.
- "Noch einmal" asks for the camera again.
- A cube left in the middle of a trick opens with its pictures in sight.
- Unit tests for the routes.

`e2e/pages/about.ts` and `e2e/support/fake-camera.ts` got one helper each.

## Packages

I added only the three you named, and TypeScript 7.1.2 is still the only one installed.

## What Vue made easier, and where I worked around it

- **Easier:** the focus mostly stays by itself, because buttons are no longer rebuilt with every change. Counts, labels and button states follow from the state.
- **Lost focus:** when a focused button disappears, a small helper (`kept-focus.ts`) moves the focus by the old rules.
- **Shifted text:** Chromium drew the text of a moved toolbar slightly out of place, so opening the card makes a new toolbar.
- **Coverage:** `tree.svg` moved to `public/`. Imported from a component, it kept the browser and unit test results from being combined.
- **Vue's warnings:** they only show in `npm run dev`. I walked through all views there, and the console is clean now. `docs/testing.md` mentions this.

## What behaves differently

- A tap on "Mischen" that is ignored because the cube is still turning no longer counts as mixed. Before, it could lead to confetti for a cube that was never mixed.
- A button that stays on the page is no longer rebuilt, so a screen reader may not repeat its name after each turn.
- After a search finds an update, the page scrolls once the new button is there, so the position can differ by a few pixels.
- The JavaScript grows from about 40 to 69 KB compressed. With the processor slowed down 4 times, the start took 118 instead of 98 ms, and the slowest view I measured, the sheet, 60 instead of 41 ms.

## Coverage

|            | Measured | Minimum |
| ---------- | -------- | ------- |
| Statements | 99.08 %  | 98 %    |
| Branches   | 96.52 %  | 94 %    |
| Functions  | 99.88 %  | 97 %    |
| Lines      | 98.38 %  | 97 %    |

The minimum per file is met as well.

## For you to decide

The item "SolidJS for the views" in `BACKLOG.md` is now obsolete. I left it because it was not part of the step, and I suggest deleting it.
