The user interface now runs entirely on Vue single-file components, and the hand-built code (`el()`, `ui.ts` and the old views) is gone. `npm run check` and `npm run build` pass, there were no console warnings or errors from the app, and nothing is committed.

I ran the old and new builds side by side with the same input. After each step I compared the page structure, focus, scroll position, storage, spoken recordings and pixels, at four screen sizes from 320 px to 1024 px. After the fixes they match, apart from the points under "What behaves differently". An installed old version also updates to the new one and works offline.

## Structure and state

- **`App.vue`** holds the header, panel, stage and confetti. It picks the view from the address and resets the cube when the view changes.
- **`views/`** has one component per view. The parts of "Mein Würfel", the sheet and "Über die App" are in subfolders.
- **`components/`** holds the shared parts, such as buttons, speech bubble, pictures and `GamePanel`.
- **Shared state** is in small modules: `navigation.ts`, `raven.ts` and `confetti.ts`.
- **Game and practice state** is in the composables `use-game.ts` and `use-practice.ts`. Everything else lives in its component.
- **Cube and camera** stay imperative behind `CubeCanvas.vue` and `CameraLayer.vue`.

## Packages and tests

- I added only the three packages you named. TypeScript 7.1.2 is still the only one.
- I added no tests to the project; the comparison scripts were temporary.
- The Vue rules of oxlint are switched on.

## What got easier, and what needed a workaround

- **Easier:** screens with changing state no longer redraw everything, and `tsc` now checks the templates too.
- **Focus:** Vue doesn't move the focus when a focused button disappears, so `focus.ts` still does that.
- **Arrow on the cube:** it has to update immediately, not in Vue's next cycle. The code review found this bug in "Spielen"; I reproduced and fixed it.
- **Scrolling:** Chrome now scrolls along when text above changes, because elements are kept. One CSS rule turns that off in the game and lesson views.
- **Repeated messages:** "Daten kopieren" clears its message first, so that screen readers announce the same text again.

## What behaves differently

- **First visit is slower:** about 1.0 s instead of 0.7 s on a simulated slow phone, because the app is about 29 KB larger (gzipped). First paint is unchanged. Repeat starts take 99 ms instead of 81 ms, and opening a view takes up to 20 ms longer.
- **Diagonal swipe in "Spielen":** if one swipe makes two moves, the mouse should now read only the final text. This comes from reading the code; I didn't test it.
- **"Merkzettel" and "Fertig":** focused buttons that stay on the page are no longer replaced on every redraw, so a screen reader may repeat them less often.

I couldn't test with a real camera, a real phone, a screen reader or by ear.

## For you to decide

- **`BACKLOG.md`:** the section "SolidJS for the views" is now outdated. I left it because you only named `README.md` and `AGENTS.md`; I suggest deleting it.
- **VS Code:** to see template errors in the editor, you may need the Vue extension and the setting `js/ts.contentMappers.enabled`. I didn't change the dev container.
