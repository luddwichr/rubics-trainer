# Step: a setting that turns off the confetti

The confetti distracts some children. So "Einstellungen" gets a setting for it.

- Below the question about reading aloud, there is a second one in the same style: "Soll Konfetti fliegen?" with the answers "Ja" and "Nein".
- "Ja" is the default, also for users who already have stored data.
- With "Nein", no confetti appears anywhere in the app. Everything else stays the same, for example the stars and the texts.
- The choice counts at once and stays after a reload. "Sterne löschen" does not change it.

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
