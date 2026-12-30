# Die Würfelmaus

A trainer for children who want to solve the magic cube (3×3).
Pippa the mouse explains it in simple German, with pictures and a 3D cube to try everything on.
The app is plain HTML, CSS and TypeScript modules, without runtime dependencies, framework or backend.
[Vite](https://vite.dev/) bundles it.

## Features

- **Lernen:** eight stations, each with a short story, moves to try and an exercise that wins a star.
  The star smiles when the exercise is won without a tip.
  Yellow stays on top until the last station, and one short trick (the "Fahrstuhl") does most of the work.
  An extra shows a shortcut for the lift, and the tips accept it, too.
  The station opened last goes on where the user stopped, with the same page or the same cube.
- **Spielen:** mix the cube, swipe to turn it, and ask for a tip at any time.
  Round arrows next to the cube turn the whole cube to the side, and so does a swipe next to the cube.
  A long swipe up or down next to the cube turns it upside down.
  Keys turn the cube, too, and "Über die App" lists them.
  A card shows the tricks of the current station while the cube stays in sight.
  After a wrong turn, the tips lead back.
- **Mein Würfel:** show a real cube to the camera or paint it by hand, then solve it together, move by move.
  Photos and painting can be mixed at any time, and the newest counts.
  The round arrows turn the cube while painting, and painting also works with the keyboard.
  When the colors cannot belong to a real cube, the wrong pieces blink if it is clear which ones they are.
  An unfinished cube is kept.
- **Merkzettel:** all tricks on one page, with a picture of how to hold the cube for each one, also to print.
  It also says what to do when no piece fits.
  Every trick can be tried on the cube, move by move.
- **Einstellungen:** for grown-ups, to turn off the automatic reading, choose the colors of the real cube, or delete the
  stars.
  The whole app then shows the cube in the chosen colors, and the lessons name them.
- **Über die App:** for grown-ups, about offline use, installation, the use of AI and the version.
  A button copies all stored data, to send them along when something does not work.
  Each topic opens with a tap.
  The view also links to the source code and to guides for beginners on
  [Wikibooks](https://de.wikibooks.org/wiki/Der_Rubik%27s_Cube_f%C3%BCr_absolute_Beginner),
  [CubeSolve](https://cubesolve.com/wie-man-einen-zauberwurfel-rubiks-cube-lost-de/) and
  [Ruwix](https://ruwix.com/the-rubiks-cube/how-to-solve-the-rubiks-cube-beginners-method/).
- **Reads aloud** everything Pippa says, with recordings that sound the same on every device.
  It starts by itself, and a button reads the text again.
- **A breeze** moves the tree, unless the device asks for less movement.
- **A cheeky raven** sits at the picnic behind the cube.
  Tap it, and it says something funny in its own voice.
- **Private and offline:** camera pictures never leave the device.
  The app can be installed and works without internet.

## Tour

The pictures show, in this order:
the start page, the stations of "Lernen", a page of a lesson, a tip in "Spielen", "Mein Würfel" while a real cube is
painted, the "Merkzettel" with all tricks, the settings, and "Über die App".

<img src="docs/start.png" width="195" alt="Start page: the mixed cube between tree and raven, Pippa asks for help, and a menu leads to all parts of the app">
<img src="docs/stations.png" width="195" alt="The stations: four have a star, three of the stars smile, and the next station is yellow">
<img src="docs/lesson.png" width="195" alt="Lesson about the lift: an arrow on the cube shows the next move, and four small pictures show the whole trick">
<img src="docs/tip.png" width="195" alt="Tip while playing: three of eight stations are done, and an arrow on the cube shows the move that Pippa explains">
<img src="docs/painting.png" width="195" alt="Painting a real cube: the front has its colors, the other sides are still grey, and each color button counts its squares">
<img src="docs/sheet.png" width="195" alt="Sheet with all tricks: a picture shows how to hold the cube, and small pictures show each move of the lift">
<img src="docs/settings.png" width="195" alt="Settings: whether Pippa reads aloud by herself, the colors of the real cube, and a button that deletes the stars">
<img src="docs/about.png" width="195" alt="About the app: what it does, and a list of topics that open with a tap">

On a wide screen, the cube is next to the text, here with the card that shows the trick of the station:

<img src="docs/wide.png" width="800" alt="Playing on a wide screen: the cube on the left, and the card with the moves of the current station on the right">

## Use

`npm run build` bundles the app from `src/` and `public/` into `dist/`, which GitHub Pages serves.
The workflow in `.github/workflows/pages.yml` runs all tests on every pull request and every push to `main`.
It deploys `main` when they pass.
The app looks for a new version when it starts and when the user comes back to it.
The start page then offers the new version, and "Über die App" has a button to search for it.
It also starts by itself after the app was fully closed, but a reload keeps the old one.
Only a push that changes `src/`, `public/` or the result of the build leads to a new version.
In the repository settings, Pages must use "GitHub Actions" as its source.
The camera only works over HTTPS or on `localhost`.
The app is untested on iPhone and iPad, because no test device is available.

```sh
npm ci                            # dev tools: tests, type check, formatter
npx playwright install chromium   # browser for the tests
npm run dev                       # http://localhost:4175/rubics-trainer/, shows every change at once
npm run serve                     # the build with its service worker, on http://127.0.0.1:4174/rubics-trainer/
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
In a git worktree, `npm run dev` and `npm run serve` use other ports and print the address.

[docs/testing.md](docs/testing.md) explains the tests, the coverage and the pictures.
[docs/voice.md](docs/voice.md) explains how to record the texts of the mouse and the raven.

[Renovate](https://docs.renovatebot.com/) opens pull requests for new versions, as set up in `renovate.jsonc`.
Minor and patch updates share one pull request, and each major update gets its own.
A version in the Dockerfile needs a `# renovate:` comment above it, otherwise Renovate does not see it.
When a pull request changes `scripts/tts/`, `.github/workflows/tts.yml` checks that recording still works.
Listen to the two recordings it attaches before you merge, because the test cannot judge the sound.

## License

[MIT](LICENSE).
The font [Andika](https://software.sil.org/andika/), made for beginning readers, is under the
[SIL Open Font License](public/OFL.txt).
