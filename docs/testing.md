# Testing

`npm run test:all` runs all checks and tests, and `npm run check` the same without the end-to-end tests.

## Rules

- Unit tests (`tests/`, `node:test`) cover the modules without page access.
  E2e tests (`e2e/`, Playwright) cover the features as a user uses them.
- Every behaviour change adds or updates a test.
- Let the name of a test say what is expected.
  Unit tests and e2e tests of edge cases test one behaviour each.
- An e2e journey may check several things on its way, because every page load costs time.
  Name its parts with `test.step`, and use `expect.soft` for independent checks of the same screen.
- Before a test checks that nothing happens, it checks that the state before was reached.
- Assert on public results, not on internals.
- Variants of a rule belong into unit tests.
  The e2e test only shows that the rule is wired up.
- The e2e tests have to work for an app with the same behaviour in another technology.
  They only rely on roles, accessible names, German texts, addresses, the data in `localStorage` and a few test ids.
  Never use CSS classes, or modules of the app inside the page.
  Add a `data-testid` only where no role, name or text identifies an element, and never put a changing value into it.
- Specs use the page objects in `e2e/pages/`, which `e2e/fixtures.ts` provides as fixtures.
  A page object names elements and what a user does with them.
  It may wait with `expect`, but what a test proves stays in the spec.
- `StoredData.seed()` stores data before the first page opens, which saves a page load.
- Cubes that several tests use are in `test-data/cubes.ts`, for unit tests and e2e tests.
- Use web-first assertions and no fixed waits.
- Every e2e test fails when the browser console shows a message (`e2e/fixtures.ts`).
  When a test provokes a message, allow just this one with `expectedMessage`.

## Build

Every start of Playwright builds the app into `node_modules/.cache/e2e-build` and serves it on a port of its own.
So `npm run build`, `npm run serve` and `npm run dev` don't disturb the tests.
With the variable `DIST`, the tests use the build in that folder instead.
The workflow does this to test `dist/` before it deploys it.
A second start in the same checkout waits until the first one has ended, see `scripts/e2e-lock.ts`.
It gives up after 3 minutes, for example while the UI mode of Playwright is open.
Worktrees don't wait for each other.
`e2e/support/deployment.ts` deploys a second version on a server of its own, to test updates.

## Coverage

`npm run test:coverage` runs all tests and lists the lines of the app that no test reaches.
It uses a build of its own that is not minified, see the mode `coverage` in `vite.config.ts`.
It writes a report to `coverage/index.html`.
It fails when a test fails or the coverage is below the minimum in `scripts/coverage.ts`.
The workflow runs it, too.
The workflow then runs `e2e/offline.spec.ts` against the build that it deploys.
Raise the minimum when the coverage grows, and don't lower it to get a change through.

## Pictures

`e2e/screenshots.spec.ts` compares screens pixel by pixel with the pictures in `docs/`, which `README.md` shows.
Never loosen the comparison or skip a picture to get a change through.
Even a wrong letter only changes a few pixels.

When a picture fails after an intended change of the look, run `npm run screenshots`.
It renews only the pictures that changed.
Look at every changed picture before you commit it.
Agents also name it in their report with what changed, so that the user looks at it.
When you did not intend the change, find its cause instead.

Other fonts change every picture, so the pictures only match in the dev container.
The workflow uses the same base image, and the test is skipped everywhere else.
A new version of Playwright or of the image can change the pictures as well.
Then rebuild the dev container before you renew them.
