The whole user interface now runs on Vue, and `el()`, its helpers and the old imperative views are gone. `npm run check` and `npm run build` pass, and nothing is committed. Three checks are still open, because auto mode blocked them.

## Still to check

- **Service worker in the browser:** offline start, and the update from the old version to this one. I only checked that its file list and page checksum match the build.
- **Vue warnings on the dev server:** it starts and serves the components, but I couldn't collect its console output while clicking through the app. Clicking through once with `npm run dev` would show any.
- **Stopping a long recording when leaving a view:** a test with short recordings showed the same stop calls in the old and new version.

## What I compared

I ran the old and the new build side by side in Chromium:

- **Views:** 14 addresses at 6 screen sizes, plus the print layout of the sheet, are pixel-identical. The one exception is the scroll position of "Lernen" at 320x568, which varies in the old version too, depending on when the font loads.
- **Use:** about 1,000 random clicks, keys and swipes gave the same content, focus, scroll position, addresses, stored data and recordings.
- **Special cases:** no WebGL, camera refused or stopped, full storage and no Navigation API also match.
- **Console:** the random runs on the build showed no errors or warnings. I didn't test Firefox, Safari or a real phone.

## Structure and state

- **`App.vue`** holds the page frame and the current route, and gives the views the cube, the panel and `go`. `routes.ts` maps addresses to views.
- **`views/`** has one component per view. "Mein Würfel", "Merkzettel" and "Über die App" are split into parts, and shared pieces are in `components/`.
- **`use-game.ts` and `use-practice.ts`** replace the `Game` and `Practice` classes.
- **`raven.ts` and `confetti.ts`** hold the little state that is shared across views.
- **The cube drawing and the camera** stay imperative behind `CubeCanvas.vue` and `CameraPicture.vue`.

## Tests and packages

I added no tests to the project; the comparison scripts are outside the repository. I added only the three packages you named. TypeScript 7.1.2 is still the only TypeScript.

## Easier than before, and workarounds

- **Easier:** most elements now stay in place, so focus is rarely lost. The parts of "Mein Würfel" are now one typed state.
- **Focus:** `panel.ts` still moves the focus on when the focused button disappears or is disabled.
- **Reading and shaking again:** the speech bubble and "Fertig" are deliberately recreated, so the same text is read again and the button shakes again.
- **Arrow on the cube:** it updates immediately instead of with the page, because a swipe asks for it right away.

## What is different

- **Start:** the JavaScript grew from 40 to 68 KB gzipped. With the processor slowed 6 times, the first view came after about 204 ms instead of 150 ms, and the sheet opened in 122 ms instead of 82 ms. The swaying cube costs practically the same.
- **Screen readers** may no longer repeat a button's name after each press, because the button is no longer replaced.
- **Markup:** there is a new `<div id="app">` with one CSS rule, and `data-name` is gone.

I also removed the SolidJS entry from `BACKLOG.md`, because this migration settles it, and turned on Vue type checking in `.vscode/settings.json`.
