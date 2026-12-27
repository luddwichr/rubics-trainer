# Die Würfelmaus

A trainer for children who want to solve the magic cube (3×3).
Pippa the mouse explains it in simple German, with pictures and a 3D cube to try everything on.
The app is plain HTML, CSS and JavaScript modules, without runtime dependencies, framework, build step or backend.

## Features

- **Lernen:** eight stations, each with a short story, moves to try and an exercise that wins a star.
  The star smiles when the exercise is won without a tip.
  Yellow stays on top until the last station, and one short trick (the "Fahrstuhl") does most of the work.
  An extra shows a shortcut for the lift, and the tips accept it, too.
  The station opened last goes on where the user stopped, with the same page or the same cube.
- **Spielen:** mix the cube, swipe to turn it, and ask for a tip at any time.
  A long swipe up or down next to the cube turns it upside down.
  Keys turn the cube, too, and "Über die App" lists them.
  A card shows the tricks of the current station while the cube stays in sight.
  After a wrong turn, the tips lead back.
- **Mein Würfel:** show a real cube to the camera or paint it by hand, then solve it together, move by move.
  Painting also works with the keyboard.
  An unfinished cube is kept.
- **Merkzettel:** all tricks on one page, with a picture of how to hold the cube for each one, also to print.
  It also says what to do when no piece fits.
  Every trick can be tried on the cube, move by move.
- **Einstellungen:** for grown-ups, to turn off the automatic reading or delete the stars.
- **Über die App:** for grown-ups, about offline use, installation and the use of AI.
  It also links to a [guide for beginners](https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner)
  on Wikibooks and to the source code.
- **Reads aloud** everything Pippa says, with recordings that sound the same on every device.
  It starts by itself, and a button reads the text again.
- **A breeze** moves the tree, and a butterfly flies around, unless the device asks for less movement.
- **A cheeky raven** sits at the picnic behind the cube.
  Tap it, and it says something funny in its own voice.
- **Private and offline:** camera pictures never leave the device.
  The app can be installed and works without internet.

## Tour

From left to right: the start page, the stations of "Lernen", a page of a lesson, and a tip in "Spielen".

<img src="docs/start.png" width="195" alt="Start page: the mixed cube between tree and raven, Pippa asks for help, and a menu leads to all parts of the app">
<img src="docs/stations.png" width="195" alt="The stations: four have a star, three of the stars smile, and the next station is yellow">
<img src="docs/lesson.png" width="195" alt="Lesson about the lift: an arrow on the cube shows the next move, and four small pictures show the whole trick">
<img src="docs/tip.png" width="195" alt="Tip while playing: three of eight stations are done, and an arrow on the cube shows the move that Pippa explains">

"Mein Würfel" while a real cube is painted, the "Merkzettel" with all tricks, the settings, and "Über die App":

<img src="docs/painting.png" width="195" alt="Painting a real cube: the front has its colors, the other sides are still grey, and each color button counts its squares">
<img src="docs/sheet.png" width="195" alt="Sheet with all tricks: a picture shows how to hold the cube, and small pictures show each move of the lift">
<img src="docs/settings.png" width="195" alt="Settings: whether Pippa reads aloud by herself, and a button that deletes the stars">
<img src="docs/about.png" width="195" alt="About the app: offline use, the home screen and the keys">

On a wide screen, the cube is next to the text, here with the card that shows the trick of the station:

<img src="docs/wide.png" width="800" alt="Playing on a wide screen: the cube on the left, and the card with the moves of the current station on the right">

## Use

GitHub Pages serves the `dist` folder as it is.
The workflow in `.github/workflows/pages.yml` runs all tests on every pull request and every push to `main`.
It deploys `main` when they pass.
In the repository settings, Pages must use "GitHub Actions" as its source.
The camera only works over HTTPS or on `localhost`.
The app is untested on iPhone and iPad, because no test device is available.

```sh
npm ci                            # dev tools: tests, type check, formatter
npx playwright install chromium   # browser for the tests
npm run serve                     # http://127.0.0.1:4174/rubics-trainer/
npm run test:all                  # format, lint, types, unit tests, end-to-end tests
npm run check                     # the same without the end-to-end tests
npm run test:coverage             # all tests, and which code of the app they reach
npm run screenshots               # renews the pictures in docs/ that have changed
npm run format
```

Or open the folder in the dev container (`.devcontainer/`).
It brings all tools, also for the voice, and Claude Code.
Log in there once with `/login`.
Claude Code can show a notification of the operating system when it waits for you.
For that, keep `scripts/notify.sh` running on the host, outside the container.
It needs Linux with `notify-send`.
The rules for coding agents are in `AGENTS.md`.
In a git worktree, `npm run serve` uses another port and prints the address.

[Renovate](https://docs.renovatebot.com/) opens pull requests for new versions, as set up in `renovate.jsonc`.
Minor and patch updates share one pull request, and each major update gets its own.
A version in the Dockerfile needs a `# renovate:` comment above it, otherwise Renovate does not see it.
When a pull request changes `scripts/tts/`, `.github/workflows/tts.yml` checks that recording still works.
Listen to the two recordings it attaches before you merge, because the test cannot judge the sound.

## Code

`dist/js/` holds these modules without any page access, which the unit tests in `tests/` cover:

- `cube.js`: the cube
- `solver.js`: the way to solve it
- `guide.js`: the helper that follows the user's moves
- `lessons.js`: the lessons
- `texts.js`: all other words of the mouse and the raven
- `pick.js`: the random choice of a sentence
- `flight.js`: the way of the butterfly
- `scan-colors.js`: the color recognition
- `store.js`: what the browser remembers, like settings, stars, unfinished cubes and the place in the lessons

Other modules work on the page:

- `main.js` starts the app and opens the view that belongs to the address
- `ui.js` holds the building blocks of the page
- `trick-card.js` shows tricks as pictures with words
- `game.js` runs exercises, free play and the solving of a real cube
- `speech.js` plays the recordings
- `renderer.js` draws the cube with WebGL
- `cube-view.js` turns swipes into moves
- `raven.js` lets the raven talk
- `butterfly.js` moves the butterfly
- `views/` holds one module per view

`sw.js` lists every file for offline use, and a test fails when one is missing.
The end-to-end tests are in `e2e/`, with one spec file per feature.

## Voice

`dist/audio/` holds one recording for each text of the mouse and the raven.
`dist/js/clips.js` says which one belongs to which text.
A test fails when a text has no recording.
After a change to a text, record what is new and listen to it:

```sh
npm run tts
```

This needs [uv](https://docs.astral.sh/uv/) and `ffmpeg`.
`npm run test:tts` only records one sentence of each speaker to `test-results/tts/`, to check the setup.
The first run downloads several GB for the speech model [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS).
The model runs on the processor, without a graphics card.
`scripts/tts/voice.json` pins it.
`voice.wav` and `raven.wav` are the samples whose voices it copies, for the mouse and the raven.
If the model pronounces a word wrongly, add how to spell it for the model under `pronunciations` in `voice.json`.
If a recording sounds wrong otherwise, count its text up under `retakes` in `voice.json` and run the command again.

## License

[MIT](LICENSE).
The font [Andika](https://software.sil.org/andika/), made for beginning readers, is under the
[SIL Open Font License](dist/fonts/OFL.txt).
