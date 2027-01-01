The whole user interface now runs on Vue, and `el()` and the old view code are deleted. After a clean `npm ci`, `npm run check` passes and `npm run build` works. Nothing is committed.

## How I checked it

I ran the same scripted sessions against the old and new builds in Chromium, at five sizes from 320×568 to 1280×800. They covered every view, whole lessons and exercises, painting, solving, a simulated camera, and keyboard use.

- **Same as before:** page content and labels, keyboard focus, scroll position, addresses, stored data, recordings played, and screenshots apart from tiny differences in text smoothing. The printed sheet is pixel-identical.
- **Leaving a view:** sound, camera and key handling stop as before.
- **Service worker:** first install, offline use and a user-started update all work.
- **Console:** no warnings from the app and no CSP violations, and no Vue warnings on the dev server.
- **Not tested:** real phones, Safari, Firefox, or a real screen reader.

## Structure and state

- **`App.vue`** holds the shell, the current address and the cube. `routes.ts` and `navigation.ts` handle the hash addresses.
- **`views/`** has one component per address. The parts of "Mein Würfel" are in `views/my-cube/`, and shared pieces are in `components/`.
- **State** lives in the component that needs it. The shared logic is in `use-game.ts`, `use-practice.ts`, `use-marks.ts` and `focus.ts`. Only the raven and the confetti have app-wide state.
- **The cube** is still drawn by the old code, behind the thin `CubeCanvas.vue`.

## Packages and tests

I added only the three packages you named. I added no tests to the project; the comparison scripts were temporary and are deleted.

## Easier, and workarounds

- **Easier:** buttons keep their focus on their own in most cases, and changing views need no manual redrawing.
- **Focus:** when a focused button disappears or is disabled, a small helper still has to move the focus.
- **Cube arrow:** it must update immediately, not in Vue's next update, because the cube reads it again within the same swipe.
- **Scrolling:** Chrome started shifting the panel when texts changed, so I turned that off for the game and lesson views in `app.css`.

## What differs from before

- **Start-up:** the script grew from 40 to 69 KB compressed. With a 4× slowed processor, the start page appears about 20–30 ms later. With a slow connection as well, it took 776 instead of 593 ms, but my test server doesn't compress files. Later visits load from the device.
- **Screen readers:** the button "Dreh!" now stays in place instead of being replaced after each move, so a screen reader may no longer repeat its name.
- **"Mischen" while the cube is still turning:** the tap is still ignored, but it no longer counts as having mixed the cube.

## Also changed

- I removed the "SolidJS for the views" item from `BACKLOG.md`, because this migration settles it.
- I turned on Vue lint rules, and a VS Code setting for type-checking `.vue` files that I couldn't try in the editor.
