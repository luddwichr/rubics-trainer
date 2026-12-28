# Backlog

## Updates and offline use on real phones

The service worker is only tested in Chromium.
After the first deploy, check on a phone with Android and, if possible, on an iPhone:

- The app starts without a network.
- After another deploy and closing the app fully, the next start or the one after it shows the new version.

A mistake here can keep users on an old version.

## Strict TypeScript for the app

All modules of the app and all unit tests move to strict TypeScript in one go.
Vite removes the types for the browser.

### Findings

- Nothing checks the types of the app so far, and `test-data/app.ts` declares some of them by hand.
- The app has 26 modules with about 4900 lines.
- With `strict` and `noUncheckedIndexedAccess`, the compiler reports 958 errors.
  467 of them are parameters without a type.
- Without the strict settings, 61 errors are left.
  A look at about 40 of them showed no real bug.
  So the gain is mainly safer changes later.
- `checkJs` with types in JSDoc would work without a build, but it needs much more text for the same checks.

### Plan

1. Rename the modules in `src/js/` and the tests in `tests/` to `.ts`.
   Imports need the ending `.ts`, because Node runs the unit tests and `spoken.ts` without a build.
2. Add both folders to `tsconfig.json` with the settings that are already there.
   The rules for the other TypeScript code apply as well: no `any`, and casts only at real boundaries.
3. Add the types from the inside out:
   1. `cube`, `solver`, `guide`, `lessons`, `texts` and the other modules without page access
   2. `store`, where the data in `localStorage` is a real boundary
   3. `ui`, `renderer`, `cube-view`, `speech` and `game`
   4. the views and `main`
4. Move the types from `test-data/app.ts` into the modules, and delete the file.
5. Let `scripts/tts/generate.py` write `clips.ts`, and adapt `spoken.ts` and `scripts/coverage.ts`.
6. Adapt the paths and rules in `AGENTS.md`, `docs/`, the skills and this backlog.
7. Delete this item.

The behaviour stays the same, so the e2e tests and the pictures must pass without a change.
Report bugs that the types reveal, and fix them separately.

### Open question

Should `sw.js` become TypeScript as well?
It needs other global types than the page, so it needs a `tsconfig.json` of its own.
The plugin would also have to compile it.
Recommendation: keep it as JavaScript, because it is short and has its own unit tests.

## SolidJS for the views

Recommendation: do not do this for now.

- The runtime added 5.7 KB gzipped in a very small example.
- The views, `ui.js` and parts of `game.js` would have to be written anew.
- The views are only about 32 of 180 KB of the source.
  The renderer, the solver and the speech gain nothing from it.
- Solid builds its templates with `innerHTML`, and a fixed `style` attribute in them would probably violate the CSP.

It would make views with changing state easier, and helpers like `keepFocus` might no longer be needed.
Look at it again when the views get much more changing state.

## Outdated packages of the voice recorder

Check now and then whether one of these has landed in a release:

- [huggingface/transformers#44517](https://github.com/huggingface/transformers/pull/44517) adds Qwen3-TTS to
  `transformers` itself.
  This is the better fix, because `qwen-tts` is no longer needed then.
- [QwenLM/Qwen3-TTS#360](https://github.com/QwenLM/Qwen3-TTS/pull/360) makes `qwen-tts` work with `transformers` 5.
  [#383](https://github.com/QwenLM/Qwen3-TTS/pull/383) is an alternative to it.
  As of December 2026, no maintainer has answered, and the last commit of the project is from March 2026.

### Current state

`qwen-tts` 0.1.1 requires exactly `transformers` 4.57.3 and `accelerate` 1.12.0.
This has these effects:

- Both packages have known vulnerabilities, and some of those in `transformers` allow running foreign code.
  The risk is low, because the app does not contain them.
  The recorder only loads one pinned version of the model and our own voice samples.
- `renovate.jsonc` turns off updates for both, so **nothing reports new vulnerabilities in them**.
- `qwen-tts` needs `onnxruntime`, which has no packages for Python 3.15 as of December 2026.
  So the recorder stays on Python 3.14, and `renovate.jsonc` turns off updates of Python for it.
- `override-dependencies` in `scripts/tts/pyproject.toml` leaves out `gradio`, which only the demo page of `qwen-tts` needs.
  Otherwise `gradio` would bring in a `pillow` with known vulnerabilities.

### Once transformers supports Qwen3-TTS

1. Check that it can clone a voice from a sample, and that it can load the model pinned in `scripts/tts/voice.json`.
   It may need a converted model, which changes `model` and `revision` there.
2. In `scripts/tts/pyproject.toml`, replace `qwen-tts` with exact versions of `transformers` and the packages that
   `generate.py` still needs.
   Remove `override-dependencies`, and `torchaudio` if nothing needs it anymore.
3. Change `record` and `record_speaker` in `scripts/tts/generate.py` to the new API.
4. Remove the rule for `accelerate` and `transformers` and the one for `python` from `renovate.jsonc`.
   `onnxruntime` goes with `qwen-tts`, so it no longer holds Python back.
5. Finish as described below.

### Once a new qwen-tts supports transformers 5

1. Update `qwen-tts` in `scripts/tts/pyproject.toml`.
2. Remove `transformers` from the rule in `renovate.jsonc`.
   Also remove `accelerate`, unless `qwen-tts` still requires an exact version of it.
3. Remove `override-dependencies` if `gradio` then allows a `pillow` without known vulnerabilities.
   Keeping it is fine too, because it saves 36 packages.
4. Remove the rule for `python` from `renovate.jsonc` if `onnxruntime` supports the newest Python by then.
   Otherwise keep the rule, and move its bullet from "Current state" to a new item.
5. Finish as described below.

### Finish

1. Run `uv lock --project scripts/tts` and `npm run test:tts`.
2. Compare the two new recordings in `test-results/tts/` with those of the old version.
   New recordings must sound like the existing ones, because `npm run tts` only records texts without a recording.
3. Delete this item.

## Direct way back from "Erklären" to the exercise

"Erklären" opens the first page of the station, and the way back to the exercise leads through all pages.
The cube of the exercise is kept meanwhile.
Recommendation: also offer a direct way back.
This still needs a decision, because it changes the behaviour.

## Lower battery use on phones

Browsers pause the drawing and the CSS animations while the app is hidden, but not everything else stops.
The ideas are in the recommended order, and none of them has been tried on a phone.
To confirm the gain, compare the battery use of the app in the settings of the phone before and after.

1. **Pause the sound.**
   The first tap starts the `AudioContext` in `src/js/speech.js`, and nothing suspends it.
   In a test it was still running after 8 seconds without anything to read.
   This is probably the biggest use of battery while the app is hidden, unless the phone pauses the sound itself.
   Suspend it when the app is hidden and when nothing is being read.
   When the user comes back, Pippa goes on where she stopped.
2. **Turn off the camera while the app is hidden.**
   The scan in `src/js/views/my-cube.js` keeps the camera and the timer for the colors, and relies on the phone to
   stop the camera.
   `comeBack` already starts the camera again.
3. **Draw the slow movements of the cube about 30 times per second.**
   The swaying, the glow and the arrow are drawn with every refresh of the screen, which is up to 120 times per second.
   Turns and swipes stay at full speed.
   The swaying may look less smooth, so this needs a look on a phone.
4. **Let the tree and the butterfly rest** after about 30 seconds without a touch, until the next one.
   They need little processor time, but they keep the screen refreshing while the cube stands still.
   This changes the look, so it still needs a decision.
   Recommendation: only do it if the other steps are not enough.
