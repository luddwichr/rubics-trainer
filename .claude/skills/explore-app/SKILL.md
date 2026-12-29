---
name: explore-app
description: Explore the app by hand with the Playwright CLI - check a UI change, reproduce a UI bug, look at a view, take a screenshot, or try the solver on many cubes. Use instead of ad-hoc server / browser scripts.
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
   Set it with `npx playwright cli localstorage-set wuerfelmaus '<json>'`, then `npx playwright cli reload`.
   For cubes in a certain state, see "Ready-made building blocks".
5. The dev server has no service worker and no CSP.
   To check one of them, start `PORT=4180 npm run serve`, which builds the app first.
   Its service worker keeps an old version until you tap "Aktualisieren" on the start page or the app is fully closed.
6. Ask for single facts with `--raw eval` or `--raw run-code`, which return just the result.
   Use `snapshot` only to get element refs for `click`, and `console error` to check for errors.
7. Screenshot: `npx playwright cli screenshot --filename=<scratchpad>/name.png`, then Read the PNG.
8. Done: `npx playwright cli close`, and stop the background command of the server if you started it.

## Ready-made building blocks

Start from these instead of writing a script from scratch.
Keep scripts in the scratchpad, not in the repository.

**A cube in a certain state.**
`test-data/cubes.ts` has them, and Node runs it without a build.
The interface `Stored` in `e2e/support/stored-data.ts` shows what the app stores.
This opens the exercise of station 3 shortly before its end:

```sh
STORED=$(node -e "import('./test-data/cubes.ts').then(({ almostDone }) =>
  console.log(JSON.stringify({ place: { station: 3, exercise: { state: almostDone(3) } } })))")
npx playwright cli localstorage-set wuerfelmaus "$STORED"
npx playwright cli goto http://localhost:4175/rubics-trainer/#/lernen/3/ueben
npx playwright cli reload
```

**A phone with touch and a sharp screen.**
`resize` only changes the size.
For the rest, open another context in `npx playwright cli --raw run-code --filename=<scratchpad>/phone.js`.
Don't launch a browser of your own.
The context takes over the stored state, and the command prints what the function returns:

```text
async (page) => {
  const context = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 412, height: 810 },
      deviceScaleFactor: 2.625,
      isMobile: true,
      hasTouch: true,
      storageState: await page.context().storageState(),
    })
  const phone = await context.newPage()
  await phone.goto(page.url())
  await phone.getByRole('button', { name: 'Tipp', exact: true }).tap()
  await phone.screenshot({ path: '<scratchpad>/phone.png' })
  await context.close()
}
```

**The solver on many cubes, without a browser.**
Import the modules by absolute path, and use `scrambled(seed)` so that a result can be repeated.
Save this as `<scratchpad>/solver.ts` and run it with `node`:

```ts
import { solve } from '/workspace/src/app/solver.ts'
import { scrambled } from '/workspace/test-data/cubes.ts'
const turns = Array.from(
  { length: 200 },
  (_, seed) => solve(scrambled(seed)).steps.flatMap(({ moves }) => moves).length,
)
console.log('longest', Math.max(...turns), 'average', turns.reduce((a, b) => a + b) / turns.length)
```

## Limits

The camera and the sound cannot be judged this way.
`e2e/support/fake-camera.ts` shows how to fake a camera, and recordings are for the user to listen to.
