The whole user interface is now built with Vue components, and `el()` and everything around it is gone. `npm run test:all` passes: 178 unit tests and 163 e2e tests, with the pictures in `docs/` unchanged. `npm run test:coverage` passes with its minimums as they were. Nothing is committed.

I also ran the old and new builds side by side on about 1,600 random taps and keys. Focus, text, scroll position, stored data and requested recordings were the same. The only differences were the build time and one CSS class with no visible effect.

## Structure and state

- **`App.vue`** holds the bar, the panel and the stage, and opens the view for the address. `router.ts` holds the routes and the way back.
- **`views/`** has one component per address. **`components/`** holds the parts, for example `GamePanel`, `MouseSpeech`, `SheetTrial` and the steps of "Mein Würfel" (`CubeScan`, `CubePaint`, `CubeSolve`).
- **`composables/`** holds shared behaviour: `useGame` (guide, history, tip, card), `usePractice`, `useKeptFocus`, `useKeyDown` and `useOpenTrial`.
- **State** lives in the view or composable that owns it. `MyCubeView` owns the step and the unfinished cube. Only the raven and the confetti have state for the whole app, because they outlive a view.
- **The cube** stays imperative behind `CubeCanvas.vue`. Views get it through `useShell()`, and the glow and arrow follow from the state.

## Tests

No existing test was changed. I added seven e2e tests and ran each of them against the old build too, where they also pass:

| New test                                                            | Reason                            |
| ------------------------------------------------------------------- | --------------------------------- |
| Focus goes to "Dreh!" when "Weiter" becomes another button          | Vue reuses elements               |
| Focus stays on "Mischen" from one game to the next                  | the button moves to another place |
| "Weiter" stays still when the mouse only finishes the previous page | late callback                     |
| Copying the data twice changes the status twice                     | screen readers announce it again  |
| Confetti goes on in the next station, then ends                     | it outlives the view              |
| "Noch einmal" tries the camera again                                | was not covered                   |
| The grid keeps its colours while the camera is off                  | was not covered                   |

## Packages

Only the three you named, pinned exactly: `vue`, `@vitejs/plugin-vue` and `@vue/content-mapper`. No existing package changed its version, and TypeScript 7.1.2 is still the only one.

## Easier than before

- Most focus handling disappeared, because buttons now stay in place.
- Undo is simpler, because each move keeps its own copy of the guide.
- Templates are type-checked, and the dev server updates components without reloading the page.

## Workarounds

- **Button bar in "Spielen":** it is rebuilt when the card opens or closes. Otherwise Chromium draws the button texts a fraction of a pixel off, and `wide.png` fails.
- **`tree.svg`** moved to `public/`. As an import it made the source map too coarse, and coverage counted code twice.
- **The app name** stays in `main.ts`, because the update tests replace it there.
- **The page frame** exists in both `index.html` and `App.vue`, so that something shows while the app loads. Change both together.

## What differs from before

- **Start:** the script grew from 40 to 69 KB compressed. On a processor slowed down 6×, the first view came about 50 ms later (334 instead of 282 ms), and the first paint at the same time. In a separate run, opening a view took 2 to 23 ms longer, most of all "Merkzettel".
- **Screen readers:** a button that keeps the focus is no longer replaced after each turn, so it may not be read out again. I did not test this with a screen reader.

I tested only in Chromium on this machine, not on a real phone.

## Coverage

|            | Before  | Now     | Minimum |
| ---------- | ------- | ------- | ------- |
| Statements | 99.08 % | 99.11 % | 98 %    |
| Branches   | 96.07 % | 96.14 % | 94 %    |
| Functions  | 99.47 % | 99.88 % | 97 %    |
| Lines      | 98.28 % | 98.39 % | 97 %    |

I ran coverage three times instead of once, because the first two runs showed the double counting and the gaps that the last tests close. I also measured the original commit once in a temporary copy. One update test failed there because of a console message, which I did not look into; it passed in every run here.

`BACKLOG.md` still advises against SolidJS and names files that no longer exist. It was not in scope, so I left it, but you can probably delete that entry.
