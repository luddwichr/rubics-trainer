# Step: migrate the user interface of the app to Vue

The app builds its page by hand with `el()` from `src/app/ui.ts`. The user wants the user interface built with Vue instead, written the way an experienced Vue developer would write it today. The app has to look and behave exactly as before.

The folder is a repository of its own. Run `npm ci` first. Work only from the code in this folder, and do not look at its public repository. The user cannot answer questions while you work.

## In scope

- All views in `src/app/views/`, and everything else that builds or changes page elements: `main.ts` (shell and routing), `ui.ts`, `game.ts`, `trick-card.ts`, `raven.ts`, `pictures.ts`, `practice.ts` and what you find beyond that. They become components with declarative state, not wrappers that call the old imperative code in an effect.
- Delete the code that the migration replaces, including `el()` and its helpers. No old and new implementation next to each other.
- The build, type check, lint, format, dev server, service worker and coverage keep working with the new technology.
- Correct the statements in `README.md` and `docs/testing.md` that the migration makes wrong. Keep that short.

## Out of scope

- New features, new texts, new recordings, a new look.
- The logic modules without page access (cube, solver, guide, lessons, texts, scan-colors, problem, store and so on) stay plain TypeScript with their unit tests. Change them only where the migration needs it.
- The drawing of the cube on the canvas (`renderer.ts`, `cube-view.ts`, `viewpoint.ts`, `arrows.ts`) stays imperative behind a thin component. The same goes for the camera and sound modules where they talk to browser APIs.
- A router, state or component library. Use what the framework itself brings, and keep the hash addresses.
- `src/app.css` stays the global stylesheet. Change it only where the markup really has to differ.

## Decisions of the user

- The CSP stays as it is: no inline scripts, no `style` attributes in markup and no loosening of the policy.
- Only use browser features that are widely available across the major browsers (Baseline "Widely available"). Anything newer needs a check that it exists, and the app has to work without it.
- The app is designed for phones from 360x640 px. On smaller ones, down to 320 px width, everything stays reachable, but it may need scrolling.
- The app stays accessible: labels, contrast and the size of what the user taps.
- The app has to start fast and turn the cube smoothly on a phone, without draining its battery.
- Use the latest stable versions: `vue` 3.5.48 and `@vitejs/plugin-vue` 6.1.2, pinned exactly. For the type check, `@vue/content-mapper` 4.0.0-alpha.20 is fine although it is an alpha (the tag `alpha`, the tag `latest` is older). If you need another package, prefer to do without. If you cannot, add it and give the reason in your report.
- TypeScript stays at 7.1.2 as the only TypeScript in `node_modules`. Do not install version 6 or `vue-tsc`, not even through another package. I checked that single-file components are type-checked, including their templates, by `tsc` 7.1.2 with `"contentMappers": [{ "package": "@vue/content-mapper", "extensions": [".vue"] }]` in the tsconfig and the flag `--runExternalCode`, and that Vite 8.4.6 builds them.
- Keep the strict compiler options of `tsconfig.base.json`.
- The e2e tests are the safety net. They were written to work with any technology, so they should pass unchanged. Adjust one only if it makes no sense with the new technology, never to hide a difference in behaviour, and list each change with its reason. You may add tests where they make the safety net better for this technology.
- The pictures in `docs/` have to match pixel by pixel without being renewed.
- `npm run test:coverage` has to work. Do not lower its minimums. If the technology makes a minimum impossible to reach, leave it failing and report the numbers.

## Acceptance criteria

- `npm run test:all` passes, and `npm run build` gives a working app with its service worker.
- The focus of the keyboard, reading aloud, announcements, and stopping of sound, camera and animation when a view is left work as before.
- No warnings or errors in the browser console.
- The app does not start or react clearly slower than before.

## Way of working

- Read `e2e/fixtures.ts`, the page objects and `src/app/` before you design the components. Decide the state and component structure first, then migrate view by view.
- Decide questions of code structure yourself. Since behaviour, look and texts stay the same, stop only if a requirement above cannot be met.
- While you work, run `npm run check` and the single specs of what you touched, several specs in one `npx playwright test` command. Only one Playwright run at a time works in a checkout.
- Run `npm run test:coverage` once, when everything else is done.
- Stop only processes you started yourself.
- Do not commit. Leave the changes uncommitted.

## Report

Name:

- the structure of the components and where the state lives
- each e2e or unit test you changed or added, with the reason
- packages you added
- where the technology made something easier than before, and where you had to work around it
- anything that behaves differently than before, even slightly
- the coverage numbers
