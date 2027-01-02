# Step: arrows that turn the whole cube

So far, the user turns the whole cube to the side by a swipe next to the cube or with the key Y. Many children do not find that out. So two round arrow buttons appear next to the cube.

- One button is to the left of the cube and one to the right, at the height of its middle. Both are completely inside the picture of the cube on every screen. On small screens they may cover a bit of the cube.
- They show an arrow to the left and to the right, as line icons like the others in the app. Their labels are "Würfel nach links drehen" and "Würfel nach rechts drehen".
- The left one does the move `y`, the right one `y'`, with the same animation as the key. They do nothing while the cube turns.
- They are there wherever the user turns the cube freely: in "Spielen", in the exercises of the lessons, and while painting in "Mein Würfel".
- In "Spielen" and in the exercises, such a turn counts like one by key, so "Zug zurück" takes it back. While painting, the fields stay with their stickers, like after a swipe.
- They are not there in any other view or part, for example not with the camera, and not while the mouse shows every move of the real cube.
- A swipe that starts next to the buttons works as before. Existing tests may swipe from a place that a button now covers.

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
