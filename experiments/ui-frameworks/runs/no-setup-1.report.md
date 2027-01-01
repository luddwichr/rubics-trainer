The app's whole user interface now runs on Vue, and the old `el()` code is deleted. Nothing is committed.

| Check                          | Result                                                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:all`             | passes: 178 unit and 159 e2e tests, with all `docs/` pictures matching without renewal                                                       |
| `npm run build`                | works; the 6 offline tests also pass against `dist`                                                                                          |
| Dev server                     | every main view opens, with no Vue warnings; the only warnings were the test browser's WebGL driver messages ("GPU stall due to ReadPixels") |
| Old and new build side by side | 280 steps on phone and wide screens; no difference in behaviour found                                                                        |

In that comparison, two of my scripted paths (the first station and an exercise) stopped partway in both builds because my script used wrong button names. The e2e tests cover those views.

## Components and state

- **`App.vue`** holds the shell, the current address, focus after a view change, the raven's sentence and the confetti. Views reach it through `useApp()` in `app-context.ts`; `routes.ts` maps addresses to views.
- **`views/`** has one component per view, with parts in `about/`, `cheatsheet/` and `my-cube/`. Each view keeps its own state; `MyCubeView` holds the parts and the draft.
- **`components/`** has the shared pieces. `CubeGame` holds the game state: guide, history, praise and tip card.
- **Shared behaviour** is in `practice.ts`, `focus.ts` and `keys.ts`.
- **Unchanged in principle:** `store.ts` still saves everything. The cube drawing stays imperative behind `TheCube`, and the camera behind `CameraPicture`.

## Tests

I changed no existing e2e or unit test and added no unit test. The three new e2e tests also pass on the old app:

| File                    | New test                                                          | Reason                                                                                            |
| ----------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `lessons.spec.ts`       | Focus goes to "Dreh!" on the last page                            | Vue keeps buttons that the old app rebuilt, so one more key press could have started the exercise |
| `lessons.spec.ts`       | Confetti keeps falling into the next station, then goes away      | The end of the confetti was untested                                                              |
| `reading-aloud.spec.ts` | A text that ends late doesn't make "Weiter" call on the next page | Same risk from kept buttons                                                                       |

## Packages and configuration

- **Added, pinned exactly:** `vue` 3.5.48, `@vitejs/plugin-vue` 6.1.2 and `@vue/content-mapper` 4.0.0-alpha.20. TypeScript 7.1.2 is still the only TypeScript installed.
- **Configuration:** type check, lint, coverage and Vite now handle `.vue` files.
- **Docs:** I corrected the technology sentence in `README.md`. Nothing in `docs/testing.md` had become wrong.

## What got easier

- Focus mostly survives updates by itself, so the old save-and-restore around every redraw is gone.
- Each piece of state has one source, and templates are type-checked.
- Confetti, the raven and the camera layer are now plain conditions in templates.

## Where I worked around Vue

- **Focus:** buttons that disappear or become disabled still need a small helper, `useKeptFocus`.
- **Deliberate rebuilds:** some elements get a `:key` so they are rebuilt, such as "Weiter" and two toolbars. Without it, one `docs/` picture differed in how the text was drawn.
- **Camera flash:** restarting it still needs a class change with a forced reflow.
- **Loading shell:** `index.html` repeats a static version of the shell so something shows before Vue starts.
- **Coverage:** Vue goes into a separate file in the coverage build, which prints a chunk-size notice. Vue's rewriting of picture addresses is off, because both had distorted the numbers.

## What behaves differently

- **Download size:** the JavaScript grew from 39.8 to 69.4 KB gzipped.
- **Speed:** I measured this with the CPU slowed 6 times, before the last small edits:

| Action               | Old    | New    |
| -------------------- | ------ | ------ |
| Start                | 161 ms | 164 ms |
| Cheat sheet          | 72 ms  | 94 ms  |
| Trying a trick there | 16 ms  | 26 ms  |
| Play                 | 28 ms  | 33 ms  |
| Tip                  | 9 ms   | 11 ms  |

- **Mixing:** tapping "Mischen" while a turn is still running no longer counts as mixed. Before, a tidy cube could then be praised wrongly.
- **Waiting update:** the start page shows the update text at once, instead of the greeting first.
- **Tree picture:** `tree.svg` is now in `public/` and has no hash in its file name.
- **Rendering:** a few pixels of text can differ faintly in rare states.

## Coverage

`npm run test:coverage` passes with the minimums unchanged. I ran it more than once, because the first runs showed the problems described above. Afterwards I only reformatted one line in `LinksOut.vue`.

|            | Old     | New     |
| ---------- | ------- | ------- |
| Statements | 99.08 % | 99.02 % |
| Branches   | 96.07 % | 96.55 % |
| Functions  | 99.47 % | 99.76 % |
| Lines      | 98.26 % | 98.40 % |

`BACKLOG.md` still lists "SolidJS for the views", which this migration makes obsolete. I left it for you to decide.
