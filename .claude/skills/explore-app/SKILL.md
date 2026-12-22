---
name: explore-app
description: Explore the app by hand with playwright-cli - check a UI change, reproduce a UI bug, look at a view, take a screenshot. Use instead of ad-hoc server / browser scripts.
---

# Explore the app with playwright-cli

`playwright-cli` is part of the dev container. Run every command from the repository root: `.playwright/cli.config.json`
there selects the installed Chromium; from another directory playwright-cli looks for Chrome and fails.

1. Start `npm run serve` as a background command. There is no build, so a reload shows every change. If the port is in use,
   the server is already running.
2. `playwright-cli open http://127.0.0.1:4174/rubics-trainer/`, then `playwright-cli resize 390 844` (a phone; the
   narrowest supported width is 320).
3. Views by address: `#/lernen`, `#/lernen/<0-8>`, `#/lernen/<1-8>/ueben`, `#/spielen`, `#/mein-wuerfel`, `#/merkzettel`,
   `#/einstellungen`.
   `playwright-cli --raw eval "() => { location.hash = '/spielen' }"` changes the view.
4. Stars and unfinished cubes are in `localStorage` under `wuerfelmaus`, e.g. `{"stars":[0,1,2]}`. Set it with `eval`, then
   reload.
5. The service worker takes files from the network first, so an old copy only shows up when the server is not running.
6. Ask for facts, not dumps: `--raw eval` / `--raw run-code` return just the result. Use `snapshot` only to get element refs
   for `click`, and `console error` to check for errors.
7. Screenshot: `playwright-cli screenshot --filename=<scratchpad>/name.png`, then Read the PNG.
8. Done: `playwright-cli close`, and stop the background command of the server if you started it.

The camera and the sound cannot be judged this way: `e2e/my-cube.spec.ts` shows how to fake a camera, and recordings are for
the user to listen to.
