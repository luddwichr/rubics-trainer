# Die Würfelmaus

A trainer for children in 1st and 2nd grade who want to solve the magic cube (3×3). Pippa the mouse explains it in simple German, with pictures and a 3D cube to try everything on. Plain HTML, CSS and JavaScript modules: no runtime dependencies, no framework, no build step, no backend.

## Features

- **Lernen:** eight stations, each with a short story, moves to try and an exercise that wins a star. Yellow stays on top until the last station, and one short trick (the "Fahrstuhl") does most of the work.
- **Spielen:** mix the cube, swipe to turn it, and ask for a tip at any time. After a wrong turn, the tips lead back.
- **Mein Würfel:** show a real cube to the camera or paint it by hand, then solve it together, move by move. An unfinished cube is kept.
- **Merkzettel:** all tricks on one page, also to print.
- **Einstellungen:** for grown-ups, to delete the stars, with a link to the source code.
- **Reads aloud** everything Pippa says, with recordings that sound the same on every device.
- **A breeze** moves the tree, and a butterfly flies around, unless the device asks for less movement.
- **A cheeky raven** sits at the picnic behind the cube. Tap it, and it says something funny in its own voice.
- **Private and offline:** camera pictures never leave the device. The app can be installed and works without internet.

## Use

GitHub Pages serves the `dist` folder as it is. The workflow in `.github/workflows/pages.yml` runs all tests on every pull request and every push to `main`, and deploys `main` when they pass; in the repository settings, Pages must use "GitHub Actions" as its source. The camera only works over HTTPS or on `localhost`.

```sh
npm ci                            # dev tools: tests, type check, formatter
npx playwright install chromium   # browser for the tests
npm run serve                     # http://127.0.0.1:4174/rubics-trainer/
npm test                          # format, lint, types, unit tests, end-to-end tests
npm run check                     # the same without the end-to-end tests
npm run format
```

Or open the folder in the dev container (`.devcontainer/`): it brings all tools, also for the voice, and Claude Code. Log in there once with `/login`. The rules for coding agents are in `AGENTS.md`.

## Code

`dist/js/` holds modules without any page access, which the unit tests in `tests/` cover: the cube (`cube.js`), the way to solve it (`solver.js`), the helper that follows the child's moves (`guide.js`), the lessons (`lessons.js`), all other words of the mouse and the raven (`texts.js`), the random choice of a sentence (`pick.js`), the way of the butterfly (`flight.js`) and the color recognition (`scan-colors.js`). `renderer.js` draws the cube with WebGL, `cube-view.js` turns swipes into moves, `raven.js` lets the raven talk, `butterfly.js` moves the butterfly, and `views/` holds one module per view. `sw.js` lists every file for offline use; a test fails when one is missing. The end-to-end tests are in `e2e/`.

## Voice

`dist/audio/` holds one recording for each text of the mouse and the raven, and `dist/js/clips.js` says which one belongs to which text. A test fails when a text has no recording. After a change to a text, record what is new and listen to it:

```sh
npm run tts
```

This needs [uv](https://docs.astral.sh/uv/) and `ffmpeg`. The first run downloads the speech model [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (several GB); it runs on the processor, without a graphics card. `scripts/tts/voice.json` pins the model, and `voice.wav` and `raven.wav` are the samples whose voices it copies, for the mouse and the raven. If a recording sounds wrong, count its text up under `retakes` in `voice.json` and run the command again.

## License

[MIT](LICENSE). The font [Andika](https://software.sil.org/andika/), made for beginning readers, is under the [SIL Open Font License](dist/fonts/OFL.txt).
