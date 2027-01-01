The app's user interface now runs on Vue, and I found no difference in how it looks or behaves beyond the small ones listed below. `npm run check` and `npm run build` pass, and nothing is committed.

## How I checked it

- **Old against new:** I ran the old and new builds through the same scripted sessions in Chromium. I compared the page content, keyboard focus, stored data, addresses, which recordings load or stop, and screenshots. This covered all views, full solves, simulated camera photos, print and four screen sizes.
- **Remaining differences there:** a few button labels and thin edges are drawn up to one pixel differently.
- **Updates and offline:** an installed old version updates to the new one, and the app then starts offline.
- **Console:** there were no Vue warnings, and no errors in the final build.
- **Speed:** on a CPU slowed down 6×, the start page appears after 174 ms instead of 148 ms. The script grew from 40 to 69 KB (compressed).
- **Not checked:** a real camera, a real phone, a screen reader, and browsers other than Chromium.

## Structure

- **`App.vue`** holds the frame, the current address, the cube and the focus after a view change. `routes.ts` and `navigation.ts` handle the addresses.
- **`views/`** has one component per address, and "Mein Würfel" has its parts in `views/my-cube/`. **`components/`** has the shared parts.
- **`composables/`** holds state that belongs to a view:
  - `use-game` and `use-practice` hold the turns.
  - `use-trials` holds the open example on the cheat sheet.
  - `use-stage` stops all sound and resets the cube for each new view.
- **App-wide state** (raven, confetti, "update ready") sits in small modules. Stored data stays in `store.ts`.

## Tests and packages

- **Tests:** I added none to the project; the comparison script was a throwaway.
- **Packages:** I added only the three you named. TypeScript 7.1.2 is still the only version.

## What Vue made easier, and workarounds

- **Easier:** buttons mostly keep their focus by themselves, and text, hints and buttons follow from the state.
- **Focus:** when a focused button disappears, a small helper (`use-kept-focus`) still has to move the focus.
- **Arrow on the cube:** it must update immediately, because the cube reads it right after a move.
- **Restarting animations:** the camera flash and the shaking button need a small trick to start again.
- **Type check gap:** a prop default that uses another prop passes the check but crashes in the browser. I hit this once and added a rule to `AGENTS.md`.

## Small differences in behaviour

- **"Mischen" during a turn:** if you tap it on a solved cube while the cube is still turning, nothing is mixed, as before. The app no longer remembers the cube as mixed, so it doesn't celebrate later.
- **Shaking "Fertig" button:** the shake is no longer cut short when you pick a colour.

## For you to decide

- `BACKLOG.md` still advises against SolidJS and mentions the deleted `ui.ts`. I left it because it was out of scope, but I suggest deleting that item.
- I turned on `.vue` type checking in `.vscode/settings.json`, but haven't tried it in the editor. For syntax colours you may also want the Vue extension in the dev container.
