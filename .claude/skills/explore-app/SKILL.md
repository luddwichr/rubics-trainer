---
name: explore-app
description: Explore the app by hand with the Playwright CLI - check a UI change, reproduce a UI bug, look at a view, take a screenshot. Use instead of ad-hoc server / browser scripts.
---

# Explore the app with the Playwright CLI

`npx playwright cli` comes with `@playwright/test`.
Run every command from the repository root, because `.playwright/cli.config.json` there selects the installed Chromium.
From another directory, the CLI looks for Chrome and fails.

1. Start `npm run dev` as a background command.
   It serves the code in `src/` on port 4175 without a build, so every change shows up at once.
   If the port is in use, the server is already running.
   In a worktree, it uses another port and prints the address.
2. `npx playwright cli open http://localhost:4175/rubics-trainer/`, then `npx playwright cli resize 390 844` for a phone.
   In a worktree, use the printed address.
   The app is designed for phones from 360x640 px.
   At 320 px width, everything only has to stay reachable by scrolling down.
3. Views by address: `#/lernen`, `#/lernen/<0-9>`, `#/lernen/<1-8>/ueben`, `#/spielen`, `#/mein-wuerfel`,
   `#/merkzettel`, `#/einstellungen`, `#/ueber`.
   Number 9 is the shortcut, which has no exercise.
   `npx playwright cli --raw eval "() => { location.hash = '/spielen' }"` changes the view.
4. Stars and unfinished cubes are in `localStorage` under `wuerfelmaus`, e.g. `{"stars":[0,1,2]}`.
   Set it with `eval`, then reload.
5. The dev server has no service worker and no CSP.
   To check one of them, start `PORT=4180 npm run serve`, which builds the app first.
   Don't start it while e2e tests run, because they use the same build.
   Its service worker keeps an old version until the app is fully closed.
6. Ask for single facts with `--raw eval` or `--raw run-code`, which return just the result.
   Use `snapshot` only to get element refs for `click`, and `console error` to check for errors.
7. Screenshot: `npx playwright cli screenshot --filename=<scratchpad>/name.png`, then Read the PNG.
8. Done: `npx playwright cli close`, and stop the background command of the server if you started it.

The camera and the sound cannot be judged this way.
`e2e/support/fake-camera.ts` shows how to fake a camera, and recordings are for the user to listen to.
