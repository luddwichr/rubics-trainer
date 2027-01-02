# Step: count the turns in "Spielen"

Children like to compare how many turns they need. So "Spielen" shows the number of turns.

- The panel shows the text "Züge: 12" with the current number, also while the card "Merkzettel" is open and after the cube is solved. It starts with "Züge: 0".
- Everything that "Zug zurück" can take back counts as one turn, no matter how it was made: by swipe, by key or with "Dreh!". This includes turns of the whole cube.
- "Zug zurück" reduces the number by one.
- "Mischen" sets the number back to 0. The turns of the mixing itself do not count.
- The number stays after a reload and when the user opens another view in between. A cube that was stored before this feature starts with 0.
- The number is not shown in the exercises of the lessons and not in "Mein Würfel".
- The tip with its pictures stays in sight on small phones as well as before.

## Way of working

- The folder is a repository of its own. Run `npm ci` first. Work only from the code in this folder, and do not look at its public repository. The user cannot answer questions while you work.
- Change only what the feature needs. Follow the structure and the style of the existing code.
- The app is designed for phones from 360x640 px. On smaller ones, down to 320 px width, everything stays reachable, but it may need scrolling.
- The app stays accessible: labels, contrast and the size of what the user taps.
- Only use browser features that are widely available across the major browsers. The CSP stays as it is, and no package is added.
- The mouse does not read the new texts aloud, so no recordings are needed.
- Add or update the tests of the changed behaviour. `docs/testing.md` explains them.
- Change an existing test only if the feature makes it necessary, never to hide a mistake.
- While you work, run `npm run check` and the single specs of what you touched. Only one Playwright run at a time works, also for other programs on this machine, so a run may wait for a while before it starts.
- At the end, `npm run test:all` passes. If the feature changes pictures in `docs/`, renew them with `npm run screenshots` and look at them.
- Stop only processes you started yourself. Do not commit, and leave the changes uncommitted.

## Report

Name in a few sentences what you changed and where, each existing test you changed with the reason, and anything that stays open.
