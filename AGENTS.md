# Die Würfelmaus

A trainer for children in 1st and 2nd grade who want to solve the magic cube. `README.md` describes the features, the
commands and the modules.

## Implementation rules

- `dist/` is the source, not a build result: plain HTML, CSS and JavaScript modules that GitHub Pages serves as they are.
  There is no build step, no framework and no runtime dependency. Browsers get the code as written, so only use what
  tablets of the last few years support
- a new file in `dist/` also belongs into `dist/sw.js`, a new module into the preloads of `dist/index.html`
- CSP (in `dist/index.html`): only own files, no inline scripts or styles, no `style` attributes in markup. Build elements
  with `el()` from `dist/js/ui.js`, never with innerHTML
- logic goes into the modules without page access (see "Code" in `README.md`), where unit tests cover it. Views never
  import each other
- keep the abstraction level within a function consistent; extract functions where it improves readability or avoids
  repetition
- kiss / yagni: don't build what might be useful, unless the user asks for it. Delete the code a change replaces
- curly braces and a new line for every if / else / for (enforced by `npm run lint`); other formatting is up to oxfmt
- code comments in English, only where they explain a non-obvious why - none that restate the code
- strict TypeScript in `e2e/` and `scripts/`: no `any`, casts only at real boundaries (JSON, DOM)
- dev tools are pinned to exact versions in `devDependencies`; add new ones only when the user agrees
- accessibility stays: labels, keyboard use and contrast are checked by axe in `e2e/page.spec.ts`, down to 320 px width

## Words and recordings

- UI texts are German, for children who are just learning to read: short main clauses, everyday words, at most 13 words per
  sentence. Pippa the mouse speaks to one child ("du")
- everything the mouse says is in `dist/js/texts.js` or `dist/js/lessons.js`, never inline in a view, and
  `scripts/tts/spoken.ts` lists all of it. Texts with changing parts are split into parts with a recording each
- the raven speaks too (`RAVEN_TEXTS` in `dist/js/texts.js`), with its own voice sample `scripts/tts/raven.wav`
- every text has a recording, and a test fails when one is missing. After changing texts, run `npm run tts` yourself (about
  a minute for a few texts, in the background) and name the new files with their texts, so the user can listen to them.
  You cannot judge the sound
- never change `dist/js/clips.js` or `dist/audio/` by hand

## Testing

- unit tests (`tests/`, `node:test`) cover the modules without page access, e2e tests (`e2e/`, Playwright) the features as a
  child uses them. Every behaviour change adds or updates a test
- the names say the expected behaviour, one behaviour per test, helpers instead of copied data
- assert on public results, not on internals; variants of a rule belong into unit tests, the e2e test only shows that the
  rule is wired up
- find elements by role and visible text first, by CSS class only where nothing visible identifies them. Web-first
  assertions, no fixed waits
- every e2e test fails when the browser console shows a message (`e2e/fixtures.ts`)

## Working as an agent

- never commit, push, create branches or discard changes (`git stash`, `reset --hard`, `restore`, `clean`) unless the user
  asks: the tree may hold their uncommitted work
- ambiguity or a decision that affects the outcome: ask the user instead of guessing. Subagents cannot ask: they stop and
  report open questions with a recommendation
- only the main session and the `implementer` edit files; all other subagents are read-only
- checks while iterating: `npm run check` (format, lint, types, unit tests, a few seconds) and single specs with
  `npx playwright test e2e/<name>.spec.ts`. Don't run the whole e2e suite yourself: after an agent changed files, a hook
  (`scripts/verify-hook.ts`) formats and runs `npm test` when the main session stops or the `implementer` reports back, and
  hands failures back
- explore the running app with the skill `explore-app`; implementation steps follow the skill `implement-step`
- tell the user when a rule in an agent instruction (`AGENTS.md`, skills, agent definitions) hinders efficient work, with a
  concrete suggestion
