# Die Würfelmaus

A trainer for early-reader children who want to solve the magic cube.
`README.md` describes the features, the commands and the modules.

## Implementation rules

- `dist/` is the source, not a build result.
  It holds plain HTML, CSS and JavaScript modules that GitHub Pages serves as they are.
  There is no build step, no framework and no runtime dependency.
- Browsers get the code as written.
  Only use what is widely available across the major browsers (Baseline "Widely available").
  Anything newer needs a check that it exists, and the app has to work without it.
- A new file in `dist/` also belongs into `dist/sw.js`.
  A new module also belongs into the preloads of `dist/index.html`.
- The CSP in `dist/index.html` only allows own files.
  Inline scripts, inline styles and `style` attributes in markup are blocked.
  Build elements with `el()` from `dist/js/ui.js`, never with innerHTML.
- Use the tokens in `:root` of `dist/app.css` for spacing, font size, radius, borders and colors.
- Logic goes into the modules without page access, where unit tests cover it.
  "Code" in `README.md` lists them.
- Views never import each other.
- Keep the abstraction level within a function consistent.
  Extract functions where it improves readability or avoids repetition.
- KISS / YAGNI: don't build what might be useful, unless the user asks for it.
  Delete the code a change replaces.
- Use curly braces and a new line for every if / else / for.
  `npm run lint` enforces this, and all other formatting is up to oxfmt.
- Use strict TypeScript in `e2e/`, `test-data/` and `scripts/`: no `any`, and casts only at real boundaries (JSON, DOM).
- Dev tools are pinned to exact versions in `devDependencies`.
  Add new ones only when the user agrees.
- Design for phones from 360x640 px.
  On smaller ones, down to 320 px width, everything has to stay reachable, but it may need scrolling.
  Tests use 360x640 px as the smallest size.
  At 320 px, `e2e/layout.spec.ts` only checks that nothing is cut off at the side.
- Keep the app accessible.
  axe checks labels, contrast and the size of what the user taps in `e2e/layout.spec.ts`, at 360 px width.

## Comments and docs

- Load the skill `prose-style` before you write or edit code comments, Markdown or a commit message.
- Write short sentences, one per line.
  Do not join clauses with a semicolon or a dash.
- Write code comments in English, and only where they explain a non-obvious why.
  Never restate the code.

## Words and recordings

- UI texts are German, for children who are just learning to read.
  Use short main clauses, everyday words and at most 13 words per sentence.
  Pippa the mouse speaks to one user ("du").
- Use the long imperative, like "Stelle" and "Drehe" instead of "Stell" and "Dreh".
  Only the raven, "Komm" and the button "Dreh!" use the short one.
- Repeat the noun instead of a pronoun that points to an earlier sentence.
  Write "Suche eine Kante. Drehe die Kante nach oben." instead of "Drehe sie nach oben."
- Everything the mouse says is in `dist/js/texts.js` or `dist/js/lessons.js`, never inline in a view.
  `scripts/tts/spoken.ts` lists all of it.
  Texts with changing parts are split into parts with a recording each.
- The raven speaks too, with its own voice sample `scripts/tts/raven.wav`.
  Its texts are `RAVEN_TEXTS` in `dist/js/texts.js`.
- Every text has a recording, and a test fails when one is missing.
  After changing texts, run `npm run tts` yourself in the background.
  It takes about a minute for a few texts.
  You cannot judge the sound, so name the new files with their texts and let the user listen to them.
- Never change `dist/js/clips.js` or `dist/audio/` by hand.

## Testing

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
  Import the modules of the app through `test-data/app.ts`, which adds the types.
- Use web-first assertions and no fixed waits.
- Every e2e test fails when the browser console shows a message (`e2e/fixtures.ts`).
  When a test provokes a message, allow just this one with `expectedMessage`.

## Worktrees

- Only work in a worktree when the user asks for it or the session already runs in one.
- Enter it with `claude --worktree`, the tool EnterWorktree or `isolation: "worktree"` of a subagent.
  After a plain `git worktree add`, the verify hook does not test it, because it follows the folder of the session.
- When you work in a worktree, NEVER edit files of the main checkout or of another worktree.
  This also covers shell commands that write there.
  Only the main session brings changes over, after it left the worktree, as described below.
- Run `npm ci` first, which takes a few seconds.
  Never link `node_modules`, because the verify hook keeps its state in there.
- A worktree starts from the last local commit.
  Uncommitted changes of the main checkout are missing, so tell the user when the task needs them.
- Each worktree has its own port for `npm run serve` and the e2e tests, see `scripts/port.ts`.
- Look into another worktree with `git -C <folder>` and absolute paths, never with `cd`.
  The verify hook would take that folder for the one you work in.
- Run `npm run tts` in one worktree at a time, because all share the Python environment of the voice.
- Verify hooks of parallel agents slow each other down, so don't compare their times with other runs.
- Run `npm run test:all` yourself before you leave a worktree with ExitWorktree.
  The verify hook only checks the folder you are in when you stop.
- To bring uncommitted changes into the main checkout:
  1. Run `git add -A` in the worktree, and save `git diff --cached --binary HEAD` as a patch outside of it.
  2. Leave with ExitWorktree and keep the worktree.
     If you cannot leave, name the patch to the user and stop here.
  3. Run `git apply` with the patch in the main checkout, without `--3way`, which would stage the changes.
     If it fails, nothing was changed, so report the conflict to the user.
  4. If both sides changed texts, leave `dist/js/clips.js` out with `--exclude` and run `npm run tts` afterwards.
- Never remove a worktree that holds changes unless the user asks.

## Working as an agent

- The tree may hold uncommitted work of the user.
  Never commit, push, create branches or discard changes unless the user asks.
  Discarding includes `git stash`, `reset --hard`, `restore` and `clean`.
- When something is ambiguous or a decision affects the outcome, ask the user instead of guessing.
  Subagents cannot ask, so they stop and report open questions with a recommendation.
- Only the main session and the `implementer` edit files.
  All other subagents are read-only.
- While iterating, run `npm run check` and single specs with `npx playwright test e2e/<name>.spec.ts`.
  `npm run check` covers format, lint, types and unit tests in a few seconds.
- Don't run the whole e2e suite yourself, because the hook `scripts/verify-hook.ts` does.
  The only exception is before you leave a worktree.
  After an agent changed files, it formats and runs `npm run test:all`, and hands failures back.
  It runs when the main session stops or the `implementer` reports back.
  While `npm run tts` runs in the background, it waits for the next stop after that.
- Explore the running app with the skill `explore-app`.
- Follow the skill `implement-step` for implementation steps.
- Tell the user when a rule in `AGENTS.md`, a skill or an agent definition hinders efficient work.
  Add a concrete suggestion.
- Stop and ask the user when missing tooling or configuration would make your work much faster or better.
  Examples are a program, access to a device or a service, or a setting of the dev container.
  Say what is missing, why it matters for the task at hand, what you expect to gain, and what it costs or risks.
  Add the exact steps to provide it, and say how to go on without it.
  Don't stop for small gains, mention those in your report.
- Watch the speed of the app and of the tooling.
  The app has to start fast and turn the cube smoothly on a phone, without draining its battery.
  There is no limit for the whole of `npm run test:all`, because its time grows with the number of tests.
  Two rules apply instead:
  - No e2e test takes longer than about 10 seconds on the machine of the user.
  - A change does not make the app, the tooling or the existing tests clearly slower.
- When something breaks these rules, tell the user and propose a fix.
  Rule out first that new tests or a busy machine are the reason.
  Load from outside the dev container does not show up in `ps`.
  Leave a cause that is not obvious to the agent `performance-analyst`.
