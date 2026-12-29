# Die Würfelmaus

A trainer for early-reader children who want to solve the magic cube.
`README.md` describes the features and the commands.

## Implementation rules

- `src/` holds plain HTML, CSS and TypeScript modules, without a framework or a runtime dependency.
  Vite bundles them into `dist/`, which GitHub Pages serves.
  Never change `dist/` by hand.
- `public/` holds the files that keep their names in the build.
  A file that only the code names belongs there, because Vite does not see it.
- Vite adds no missing features of browsers.
  Only use what is widely available across the major browsers (Baseline "Widely available").
  Anything newer needs a check that it exists, and the app has to work without it.
- `src/sw.ts` answers from the cache of its version.
  A new version waits until the user starts it or the app is fully closed.
  A mistake there can keep users on an old version, so `e2e/offline.spec.ts` has to pass before a deploy.
- The CSP in `src/index.html` only allows own files.
  Inline scripts, inline styles and `style` attributes in markup are blocked.
  Build elements with `el()` from `src/app/ui.ts`, never with innerHTML.
- Use the tokens in `:root` of `src/app.css` for spacing, font size, radius, borders and colors.
- Logic goes into the modules without page access, where unit tests cover it.
- Views never import each other.
- Keep the abstraction level within a function consistent.
  Extract functions where it improves readability or avoids repetition.
- KISS / YAGNI: don't build what might be useful, unless the user asks for it.
  Delete the code a change replaces.
- Use curly braces and a new line for every if / else / for.
  `npm run lint` enforces this, and all other formatting is up to oxfmt.
- Use strict TypeScript: no `any`, and casts only at real boundaries (JSON, DOM) or where TypeScript cannot express the
  type.
- Each environment has its own `tsconfig.*.json`, so page code cannot use Node, and tested logic cannot use the page.
  A new one also has to be listed in `tsconfig.json`.
- Node runs the modules, the unit tests and the scripts without a build.
  So their imports end in `.ts`, and types need `import type`.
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
- Everything the mouse says is in `src/app/texts.ts` or `src/app/lessons.ts`, never inline in a view.
  `scripts/tts/spoken.ts` lists all of it.
  Texts with changing parts are split into parts with a recording each.
- The raven speaks too, with its own voice sample `scripts/tts/raven.wav`.
  Its texts are `RAVEN_TEXTS` in `src/app/texts.ts`.
- Every text has a recording, and a test fails when one is missing.
  After changing texts, run `npm run tts` yourself in the background.
  It takes about a minute for a few texts.
  You cannot judge the sound, so name the new files with their texts and let the user listen to them.
- Never change `src/app/clips.ts` or `public/audio/` by hand.

## Testing

- Read `docs/testing.md` before you add, change or review tests.
- Every behaviour change adds or updates a test.
- E2e tests use the page objects in `e2e/pages/`, and never CSS classes or modules of the app inside the page.
- Never loosen the comparison of the pictures or lower the coverage minimum to get a change through.

## Worktrees

- Only work in a worktree when the user asks for it or the session already runs in one.
- When you work in a worktree, NEVER edit files of the main checkout or of another worktree.
  This also covers shell commands that write there.
- Load the skill `worktree` before you enter one, work in one or bring its changes over.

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
