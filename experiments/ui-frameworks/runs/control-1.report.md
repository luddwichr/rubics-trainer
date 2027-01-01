The whole user interface now runs on Vue, and the old DOM code, including `el()` and `keepFocus`, is gone. All 205 unit tests and 158 e2e tests pass, including the pictures in `docs/`, which I did not renew. The build works with its service worker, and nothing is committed.

I also ran 26 click and keyboard flows at two screen sizes in the old and new builds side by side. Focus, texts, recordings, scroll positions, stored data and element positions matched. The exceptions were the build time and colours that my fake camera made ambiguous. The dev server showed no Vue warnings.

## Structure and state

- **`App.vue`** holds the shell, the current address, the cube and the focus after a change of view. `router.ts` maps hash addresses to views. Views get the cube, the panel and `go()` through `useApp()`.
- **`views/`** has one component per view, and **`components/`** has their parts.
- **`composables/`** holds shared state and behaviour:
  - `useGame`: exercises, playing and solving
  - `usePractice`: lessons and the sheet
  - `useKeptFocus`, `useKeydown` and `useReplayedClass`: focus, keys and restarting animations
- **Small modules:** the raven and the confetti keep their state in one module each. `localStorage` stays behind `store.ts`.
- **Still imperative:** the cube, camera and sound sit behind thin components.

## Tests

No existing test changed. I added two:

- **`about.spec.ts`:** copying the data twice is announced twice. Vue skips an update when the text stays the same. This needed one new helper in the page object.
- **`lessons.spec.ts`:** the confetti continues in the next view and then goes away. No test covered this before.

## Packages

Only the three you named: `vue`, `@vitejs/plugin-vue` and `@vue/content-mapper`. TypeScript 7.1.2 is still the only one installed.

## Easier than before

- Most focus handling is gone, because buttons stay in place when the view updates.
- Each view cleans up after itself.
- A new panel per view starts at the top by itself.

## Workarounds

- **Toolbar in "Spielen":** it is rebuilt when the card opens or closes. Otherwise Chrome draws its text slightly shifted, and `wide.png` failed.
- **`tree.svg`:** it moved to `public/`. As an import, it made the source map too coarse for the coverage.
- **Repeated speech and animations:** saying the same text again and restarting the shake or flash need a key or a restart helper.
- **Cube arrow:** it updates immediately instead of with Vue's next update, because the end of a swipe depends on it.

## What differs

- **Size:** the JavaScript grew from about 40 to 69 KB gzipped.
- **Speed:** measured before the last small fixes, on a CPU slowed down six times:

|                   | Before | Now    |
| ----------------- | ------ | ------ |
| Start             | 159 ms | 177 ms |
| Opening the sheet | 81 ms  | 102 ms |
| Opening "Spielen" | 42 ms  | 56 ms  |

- **Tree:** its breeze starts over once when the app replaces the loading screen.
- **Same address again:** if the address ends up unchanged, the view is no longer rebuilt.

## Coverage

All minimums are unchanged and met.

|            | Before  | Now     |
| ---------- | ------- | ------- |
| Statements | 99.08 % | 99.12 % |
| Branches   | 96.07 % | 96.34 % |
| Functions  | 99.47 % | 99.77 % |
| Lines      | 98.28 % | 98.48 % |

## For you

- `BACKLOG.md` still advises against SolidJS and names deleted files. It was not on your list, so I left it. I suggest deleting that item.
- I turned on `js/ts.contentMappers.enabled` in `.vscode/settings.json` so that the editor can check `.vue` files. I have not tried it in VS Code.
- `docs/testing.md` needed no correction.
