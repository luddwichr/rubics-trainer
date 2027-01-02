# UI framework comparison

This experiment replaced the hand-built user interface of the app with React, Vue, Angular, Solid and Svelte.
Each version is based on `6488dad` from `main`.
The measurements are from 2026-12-29, and those of the code quality from 2027-01-02.

This document is on the branch `experiment/comparison`.
The folder [experiments/ui-frameworks](../experiments/ui-frameworks/README.md) on it has the scripts, the briefs and all
versions as patches.

## Conclusion

The current code without a framework remains the best fit for this app.
Every framework version has more code and starts more slowly.
If the app gets a framework, Vue is the first choice and Svelte is close behind.
No framework made three small features cheaper or safer to build, see "Change tasks".
The reviewers rate most versions with Vue a bit higher than `main`, mainly for readability and clearer parts.
So the question is worth asking again when the app gets many more views with changing state.

## Setup

|         | Version | Type check with TypeScript 7.1.2     | Patch           |
| ------- | ------- | ------------------------------------ | --------------- |
| React   | 19.3.1  | `tsc`                                | `react-first`   |
| Vue     | 3.5.48  | `@vue/content-mapper` 4.0.0-alpha.20 | `vue-first`     |
| Angular | 22.3.4  | `tsc`, but templates are unchecked   | `angular-first` |
| Solid   | 2.0.6   | `tsc`                                | `solid-first`   |
| Svelte  | 5.63.0  | `@sveltejs/ts-content-mapper` 0.2.2  | `svelte-first`  |

- TypeScript 7.1.2 is the only TypeScript in every version.
- Angular's own compiler needs TypeScript 6, so its version uses `@oxc-angular/vite` 0.0.48.
- The logic modules, the drawing of the cube and `src/app.css` were out of scope.
- One agent (`implementer` with Claude Opus 5.6) built each version, one after the other.
- Five test suites at once overload the machine, and even unchanged copies of `main` then fail.
- All versions pass `npm run test:all` with the tests of `6488dad`, and all pictures match without being renewed.
  The section "Defects" says how they do with newer tests.
- No test was loosened to hide a difference in behaviour.
  React's version allows more taps in the raven test, because React shifts the fixed random sequence.

## Code

The table counts the files in `src/app` that are not identical in all versions, without comments and blank lines.

|                  | main | React | Vue   | Angular | Solid | Svelte |
| ---------------- | ---- | ----- | ----- | ------- | ----- | ------ |
| Lines            | 2400 | 2952  | 2667  | 3141    | 2878  | 2604   |
| Compared to main |      | +23 % | +11 % | +31 %   | +20 % | +9 %   |
| Files            | 19   | 36    | 57    | 44      | 24    | 56     |
| Lines per file   | 126  | 82    | 47    | 71      | 120   | 47     |

## Performance

|                      | main   | React  | Vue    | Angular | Solid  | Svelte |
| -------------------- | ------ | ------ | ------ | ------- | ------ | ------ |
| JavaScript, minified | 110 kB | 338 kB | 190 kB | 308 kB  | 165 kB | 183 kB |
| JavaScript, gzip     | 40 kB  | 108 kB | 69 kB  | 99 kB   | 59 kB  | 66 kB  |
| Build                | 0.26 s | 0.31 s | 0.43 s | 0.40 s  | 0.33 s | 0.61 s |
| Full type check      | 0.18 s | 0.17 s | 0.51 s | 0.17 s  | 0.19 s | 0.58 s |
| Start                | 106 ms | 173 ms | 129 ms | 154 ms  | 148 ms | 130 ms |
| Open "Lernen"        | 18 ms  | 20 ms  | 23 ms  | 25 ms   | 21 ms  | 22 ms  |
| Open "Spielen"       | 19 ms  | 25 ms  | 27 ms  | 32 ms   | 26 ms  | 28 ms  |
| Open "Merkzettel"    | 52 ms  | 53 ms  | 72 ms  | 94 ms   | 74 ms  | 81 ms  |

- Build and type check are medians of 5 and 3 runs.
- Start and views are medians of 11 runs in Chromium with a CPU slowed down 4 times.
  They leave out the download, because the server was local.
- The type check of Angular is fast because it skips the templates.

## Code quality

These results follow the section "Quality rules", whose weights and points were fixed before.

### Points of the reviewers

Three independent reviewers rated all 14 versions and `main` from 1 (poor) to 5 (very good).
The table shows the median of the three, and the weighted sum with the lowest and highest sum of a single reviewer.
The sum is made from the medians, so it can lie outside of the range.

| Version         | Change | Robust | Readable | Separate | Types | Few workarounds | Sum  | Range        |
| --------------- | ------ | ------ | -------- | -------- | ----- | --------------- | ---- | ------------ |
| `no-tests-3`    | 5      | 5      | 4        | 3        | 4     | 4               | 4.30 | 4.00 to 4.30 |
| `no-tests-2`    | 5      | 4      | 4        | 4        | 4     | 4               | 4.25 | 4.00 to 4.45 |
| `control-2`     | 5      | 5      | 4        | 3        | 4     | 3               | 4.20 | 4.05 to 4.20 |
| `no-tests-1`    | 4      | 5      | 4        | 3        | 4     | 4               | 4.05 | 3.95 to 4.30 |
| `neither-1`     | 4      | 5      | 4        | 3        | 4     | 4               | 4.05 | 3.80 to 3.95 |
| `control-1`     | 4      | 5      | 4        | 3        | 4     | 3               | 3.95 | 3.75 to 3.95 |
| **main**        | 4      | 5      | 3        | 2        | 5     | 4               | 3.80 | 3.55 to 3.80 |
| `react-first`   | 4      | 3      | 4        | 4        | 5     | 3               | 3.80 | 3.60 to 3.80 |
| `no-setup-2`    | 4      | 4      | 4        | 3        | 4     | 3               | 3.75 | 3.75 to 3.85 |
| `neither-2`     | 4      | 4      | 4        | 3        | 4     | 3               | 3.75 | 3.50 to 3.75 |
| `vue-first`     | 4      | 3      | 4        | 4        | 4     | 3               | 3.70 | 3.70 to 3.95 |
| `svelte-first`  | 4      | 3      | 4        | 3        | 5     | 3               | 3.65 | 3.35 to 3.95 |
| `solid-first`   | 4      | 3      | 3        | 3        | 5     | 3               | 3.45 | 3.35 to 3.45 |
| `angular-first` | 4      | 4      | 3        | 2        | 1     | 2               | 3.00 | 2.60 to 3.45 |
| `no-setup-1`    | 3      | 3      | 3        | 2        | 4     | 3               | 2.95 | 2.80 to 3.20 |

- **The middle is close.**
  The reviewers themselves say that small differences there mean little.
- **The versions with Vue differ more from each other than most frameworks do.**
  Their sums go from 2.95 to 4.30, and those of the five first versions from 3.00 to 3.80.
  So a single version says little about its framework.
- **All five runs with the setup for agents have at least 3.95 points.**
  The four runs without it have 2.95 to 4.05.
  This is a hint that the setup helps, but with so few runs it is no proof.
- **The weak spot of `main` is the separation.**
  The rules of the game and the drawing are in one class.
  It has the best type check and few workarounds.
- **In almost all versions, the painting is one large component** that holds its rules itself.
  Only `vue-first` takes them out.
- The ratings of the three reviewers were more than one point apart only once, for the separation in `angular-first`.
- The robustness mostly repeats the defects in the measurements, because the reviewers knew them.

### Change tasks

Agents built three features in `main` and in the first version with each framework, twice each.
All 36 sessions built their feature correctly, and broke no other test.
The numbers are means of the six sessions of a version.

| Version | Files in `src` | Lines without styles | Files, arrows | Files, counter | Files, confetti | Cost  |
| ------- | -------------- | -------------------- | ------------- | -------------- | --------------- | ----- |
| main    | 4.0            | 47                   | 5, 5          | 4, 4           | 3, 3            | $1.21 |
| Vue     | 5.2            | 34                   | 7, 8          | 5, 5           | 3, 3            | $1.19 |
| Svelte  | 5.2            | 53                   | 8, 7          | 5, 5           | 3, 3            | $1.20 |
| Angular | 4.5            | 46                   | 7, 6          | 4, 4           | 3, 3            | $1.22 |
| Solid   | 5.5            | 55                   | 7, 7          | 4, 4           | 5, 6            | $1.32 |
| React   | 7.5            | 80                   | 12, 11        | 6, 6           | 5, 5            | $1.49 |

- **No framework makes these features cheaper than `main`.**
  Vue needs the fewest lines, but more files.
- **React needs the most files, lines and tokens**, in the sum of all tasks.
- The features are small, and an agent built them.
  Larger changes, or a human developer, could give another picture.
- In the check of one React session, two more tests failed.
  Both passed ten times in a row afterwards, so the busy machine was the reason.

### Measurements of the code

| Version         | Faults survived, of 5 | Type mistakes found, of 5 | Files above 200 lines | Reach of a module | Effects |
| --------------- | --------------------- | ------------------------- | --------------------- | ----------------- | ------- |
| main            | 5                     | 5                         | 4                     | 0.19              | 0       |
| `react-first`   | 4                     | 5                         | 1                     | 0.19              | 35      |
| `vue-first`     | 5                     | 4                         | 1                     | 0.14              | 12      |
| `angular-first` | 5                     | 0                         | 3                     | 0.17              | 4       |
| `solid-first`   | 4                     | 5                         | 4                     | 0.18              | 13      |
| `svelte-first`  | 4                     | 5                         | 1                     | 0.13              | 8       |
| Later Vue runs  | 5                     | 4                         | 1                     | 0.12 to 0.14      | 7 to 13 |

- React, Solid and Svelte do not survive an error while a view is drawn.
  The user cannot open another view until a reload.
- The type check of Vue does not notice when a handler expects another type than the event has.
  The type check of Angular does not look into the templates at all.
- No version has a cycle between its modules or uses `any`.
- Unit tests reach only 1 to 4 % of the lines that differ between the versions, because nearly all of them need a page.

### Differences from the rules

- The reviewers did not know the results of the change tasks, because both ran at the same time.
  Their points for "Ease of change" come from reading the code.
- Only `main` and the first versions got change tasks.
  The sessions had no setup for agents and no reviewer.
- The type mistakes were planted in a small component of its own that was added to each version.
  So they test the type check, not the code of the version.
- The user did not rate a part before.
- Two reviewers were Claude Opus 5.6 and one was Claude Sonnet 5.6.
  Claude Opus 5.6 also built all versions.
- The reviewers saw letters instead of names, each in another order.
  One of them read two versions in the wrong order.
- `jscpd`, `knip` and the count of conditions in templates were left out.
- The reviews cost $16 and the change tasks $46.

## Quality rules

These rules were written before the measurement, so that nobody could fit the weights and limits to a result.

### What counts

The base is the maintainability of [ISO/IEC 25010](https://quality.arc42.org/standards/iso-25010): modularity,
reusability, analysability, modifiability and testability.
Reusability is left out, because this is a single app.
Robustness, type safety and workarounds are added, because the versions differed most visibly there.

| Dimension                  | Weight | Question                                                               |
| -------------------------- | ------ | ---------------------------------------------------------------------- |
| Ease of change             | 25 %   | How much has to be touched and understood for a typical change?        |
| Robustness                 | 20 %   | Does the app keep working when something unexpected happens?           |
| Readability                | 20 %   | Does a developer who knows the framework understand a file on its own? |
| Separation and testability | 15 %   | Can the logic be tested without a page?                                |
| Type safety                | 10 %   | Does the type check find mistakes, also in templates?                  |
| Few workarounds            | 10 %   | Does the code work with the framework instead of around it?            |

The weights are a matter of taste.
Ease of change counts most, because it is the reason to use a framework at all.
The result is the profile of all six dimensions.
The weighted sum only decides between versions with a similar profile.

Three principles apply:

- **Observed behaviour counts more than metrics, and metrics count more than impressions.**
  Metrics of the source text say little on their own.
  Cognitive complexity fits
  [reading time and perceived difficulty](https://arxiv.org/abs/2007.12520), but the evidence for correct understanding
  is mixed.
  A [later study](https://www.sciencedirect.com/science/article/abs/pii/S0164121222002370) sees no clear advantage over
  older metrics.
- **A metric has to treat all frameworks the same.**
  A number that depends on the syntax of a framework is only a hint for the reviewers.
- **`main` is measured in the same way.**
  Only code in files that are not identical in all versions counts, like in the section "Code".

### Requirements

A version that misses one of these is still measured, but the result names it first:

- `npm run test:all` passes, also with the newest e2e tests that fit the features of the version.
- No test was loosened to hide a difference in behaviour.
- The type check covers the templates.

### Measurements

The tools run from a folder outside the repository, so no version gets a new dependency.
A trial on 2026-12-31 showed which tools work with these versions.

| Measurement      | Dimension       | Tool                                       | Value                                     |
| ---------------- | --------------- | ------------------------------------------ | ----------------------------------------- |
| Change tasks     | Ease of change  | An agent, `git diff --stat`, e2e tests     | Files, lines, tokens, failures            |
| Dependencies     | Ease of change  | Small Vite plugin                          | Cycles, reach of a module                 |
| Fault probes     | Robustness      | Playwright                                 | Faults the app survives, of 5             |
| Newest e2e tests | Robustness      | Playwright                                 | Failed tests                              |
| Large units      | Readability     | `lizard` 1.26.3 with `-Ecognitive`         | Functions above 30 lines or complexity 10 |
| Large files      | Readability     | Count of lines                             | Files above 200 lines                     |
| Unit-tested code | Testability     | `node --test --experimental-test-coverage` | Lines reached, of all lines               |
| Type probes      | Type safety     | `npm run typecheck`                        | Planted mistakes found, of 5              |
| Type escapes     | Type safety     | `oxlint`                                   | `any`, casts and `!` per 1000 lines       |
| Manual work      | Few workarounds | `grep`                                     | Page access, waits and effects            |

**Change tasks** are the most important measurement, because they test the ease of change directly.
Every version gets the same three tasks, each in a fresh copy and a fresh session with the same model and brief:

1. Add the arrows next to the cube from `fbb2e3c`.
   This change really happened on `main`, and its e2e tests decide whether it works.
2. Show the number of turns in "Spielen", also after "Zug zurück" and a reload.
3. Add a setting that turns off the confetti.

The e2e tests for the tasks 2 and 3 are written before, and the agent sees none of the three sets.
Each task runs twice, because a single run depends on chance.

**Dependencies** come from a Vite plugin that reads `getModuleInfo()` in `buildEnd`, and joins the parts of a component
into one module.
The reach is the average share of modules that a module needs directly or indirectly.
In the trial, it was between 0.13 (Svelte) and 0.19 (React), and no version had a cycle.
Imports of types alone are missing.
`dependency-cruiser` 18.9.1 found no modules in the trial, so it is not used.

**Fault probes** cause the same five faults in each version: an error in a click handler, an error while a view is drawn,
a full or blocked `localStorage`, a camera that stops, and a recording that is missing.
The app survives a fault when the user can go back to the start page and open another view without a reload.

**Type probes** plant five mistakes in each version: a wrong type of a property, a missing property, a misspelled
function in a template, a wrong value of an event, and a wrong field in a loop.
In the trial, the type check of Vue found both mistakes that were planted in a template.

**Large units** need care with templates.
`lizard` counts the markup of Svelte, but not the templates of Vue.
In React and Solid, the markup is a part of the function.
So functions with markup are listed apart, and conditions and loops in all templates are counted with a small script.
Averages are useless, because every version has a mean cyclomatic complexity of 1.7 to 1.9.

**Unit-tested code** is divided by all lines in `src/app`, because Node leaves out files that no test loads.

**Type escapes** come from the rules `no-explicit-any`, `consistent-type-assertions` and `no-non-null-assertion`.
`oxlint` only checks the scripts, so templates are searched by hand.
The trial counted 8 to 11 casts and 113 to 143 `!` in all of `src/app`, most of them in code that all versions share.

**Manual work** counts three groups:

- access to the page, like `querySelector`, `focus()`, `classList` and `scrollTop`
- waiting for the framework, like `flushSync`, `nextTick`, `tick`, `flush` and `afterNextRender`
- effects, like `useEffect`, `watch`, `createEffect` and `$effect`

The numbers are a list of places for the reviewers, because frameworks need these tools to a different degree.
In the trial, React had 25 effects and Angular had 4.

Two more tools only guard against outliers and give no points.
`jscpd` 5.5.0 with `--min-tokens 40` found two tiny duplicates in Svelte and none elsewhere.
`knip` 6.59.0 found the same single unused export in React, Vue and Svelte.

Mutation testing with Stryker is left out.
It mostly rates the tests, which are nearly the same in all versions, and it would run the e2e tests for every mutant.

### Points

Each dimension gets 1 to 5 points.
2 and 4 are between the descriptions.

| Dimension                  | 1 point                             | 3 points                               | 5 points                                |
| -------------------------- | ----------------------------------- | -------------------------------------- | --------------------------------------- |
| Ease of change             | Tasks fail or break other views     | Tasks work, but touch unrelated files  | Tasks work at once, in the obvious file |
| Robustness                 | Survives at most 1 fault            | Survives 3 faults                      | Survives all, and no known defect       |
| Readability                | Only clear with several files open  | Clear, with some long or mixed parts   | Each file has one clear purpose         |
| Separation and testability | Rules of the game sit in components | Some rules need a page to be tested    | Components only show state              |
| Type safety                | Templates are unchecked             | Finds 3 probes, or has avoidable casts | Finds all probes, casts only at borders |
| Few workarounds            | Depends on timing or on internals   | Some, each with a reason in a comment  | None that a developer would question    |

### Review

Metrics cannot judge names, structure and whether the code is idiomatic.
Reviewers do that, with these rules:

- Three independent reviewers rate every version, each in a fresh session.
  At least one of them uses another model than the versions were built with, because a model may prefer its own style.
- They get the measurements, but neither the old points nor the time and cost of the versions.
- Each reviewer reads the versions in another order, because
  [the order can sway a judge that otherwise gives stable answers](https://arxiv.org/abs/2606.19544).
- They all read the same four parts: the painting, the panel of the game, the "Merkzettel" and the change of views.
- Every rating names at least two places as `file:line`, one for and one against the version.
  A rating without them does not count.
- They judge by the customs of the framework.
  The official lint rules of each framework help to find places, but their counts are not compared.
- The result is the median, together with the lowest and the highest rating.
  When they are more than one point apart, the named places are checked again.
- A difference of one point in one dimension is no reason to prefer a version.
- The user rates one part before seeing the results, to check whether the reviewers share their taste.

## Defects

| Version                         | Defect                                                                                       | Evidence                            |
| ------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------- |
| React                           | Loses the keyboard focus after the last move of a lesson or an example on the "Merkzettel"   | Seen in the browser                 |
| React                           | One uncaught error leads to a blank page, until a reload                                     | Provoked in the browser             |
| Solid                           | One uncaught error stops all views, until a reload                                           | Provoked in the browser             |
| Svelte                          | An error while a view is drawn stops all views, until a reload                               | Provoked in the browser             |
| Vue, Svelte                     | The cube can stop in the wrong position after a swipe to the side in "Spielen"               | Compared with `main` in the browser |
| main, React, Vue, Solid, Svelte | "Mischen" during the turn that solves the cube mixes nothing, but the mouse praises the user | Provoked in the browser             |
| All                             | A screen reader does not announce "Daten kopieren" again when the user copies twice          | Found by an added test              |
| Svelte                          | A second wrong turn in a row does not scroll the text back into sight                        | Only read in the code               |

`main`, Vue and Angular kept working after every provoked error.

The last defect is on `main`, too, and the versions took it over.

The tests of `6488dad` did not notice any of these defects.
Newer tests on `main` catch only the lost keyboard focus.
All versions ran on 2026-12-31 with the e2e tests of `0fcb467`, whose app is the same as in `6488dad`:

| Version                     | Passed | Failed |
| --------------------------- | ------ | ------ |
| main                        | 160    | 0      |
| Vue, Angular, Solid, Svelte | 160    | 0      |
| React                       | 157    | 3      |

- Two failures of React are the lost keyboard focus, once in a lesson and once on the "Merkzettel".
- The third one is the raven test, because this run used the original limit of taps.
- No test covers the uncaught errors in React and Solid, or the scrolling in Svelte.
- The repeated "Daten kopieren" was only found on 2026-12-31, by tests from the section "Results of the runs".
- The e2e tests of `fbb2e3c` do not fit, because they test arrows next to the cube that the versions do not have.

## Effort

|                  | React  | Vue    | Angular | Solid  | Svelte |
| ---------------- | ------ | ------ | ------- | ------ | ------ |
| Working time     | 36 min | 32 min | 23 min  | 18 min | 31 min |
| Model calls      | 34     | 39     | 26      | 27     | 35     |
| Tool calls       | 65     | 63     | 44      | 42     | 60     |
| Bash             | 56     | 58     | 35      | 34     | 53     |
| Tool call errors | 2      | 2      | 0       | 0      | 1      |

The working time includes the test runs of the agent.

The five versions took 274 tool calls together.
The reviewer made 35 in 8 model calls, and the coordination made 58 in 37 model calls, 6 of them to start the agents.
That is 367 tool calls for the whole experiment.

- The counts come from the logs of the main session and of all 6 subagents.
  None of the subagents started another one.
- The token sums of the same logs match the table below exactly, so no log is missing or counted twice.
- One Bash call often runs several commands, so the number of tool calls says little about the amount of work.

7 of the 367 tool calls ended with an error, 5 in the versions, 2 in the coordination and none in the review:

| Agent        | Tool   | Error                                                               |
| ------------ | ------ | ------------------------------------------------------------------- |
| React        | Bash   | Node refused to strip the types of a file in `node_modules`         |
| React        | Bash   | Harmless, a search for running processes found nothing              |
| Vue          | Bash   | A script of the agent was missing, because its folder did not exist |
| Vue          | Report | The verify hook refused it, because a new focus test failed         |
| Svelte       | Bash   | The Python package `PIL` for comparing pictures is not installed    |
| Coordination | Bash   | Harmless, a folder to list did not exist                            |
| Coordination | Bash   | Trial of an Angular plugin, whose installation failed               |

These are only the calls that Claude Code marks as errors.
A Bash call counts as failed when its last command fails, so the real number of failed commands can be higher.
A failed test or type check in the middle of a call or before a pipe does not show up.

### Time

The table shows where the time of each run went, in minutes.
It also covers the runs of the section "Further experiments", which have small letters.

| Run          | Total | Model | Thinking | Project's e2e tests | Own browser scripts | Waiting for the reviewer | Rest |
| ------------ | ----- | ----- | -------- | ------------------- | ------------------- | ------------------------ | ---- |
| React        | 35.9  | 14.0  | 6.7      | 17.5                | 3.4                 |                          | 1.0  |
| Vue          | 31.5  | 13.2  | 5.5      | 6.0                 | 11.0                |                          | 1.3  |
| Angular      | 23.4  | 13.9  | 7.1      | 6.9                 | 1.8                 |                          | 0.8  |
| Solid        | 18.2  | 11.2  | 5.2      | 3.4                 | 2.8                 |                          | 0.8  |
| Svelte       | 30.6  | 13.9  | 6.6      | 9.1                 | 6.6                 |                          | 1.0  |
| `control-1`  | 26.1  | 13.4  | 5.9      | 6.9                 | 1.7                 | 2.0                      | 2.2  |
| `control-2`  | 31.9  | 15.2  | 7.6      | 6.2                 | 3.4                 | 6.2                      | 0.9  |
| `no-tests-1` | 20.3  | 13.9  | 6.7      |                     | 5.7                 | 0.2                      | 0.5  |
| `no-tests-2` | 33.3  | 13.5  | 6.0      |                     | 13.0                | 6.0                      | 0.8  |
| `no-tests-3` | 34.1  | 14.8  | 6.9      |                     | 14.6                | 4.2                      | 0.5  |
| `no-setup-1` | 29.3  | 16.1  | 8.2      | 4.7                 | 7.2                 |                          | 1.3  |
| `no-setup-2` | 26.7  | 14.8  | 7.4      | 6.6                 | 5.1                 |                          | 0.2  |
| `neither-1`  | 23.0  | 14.5  | 6.7      |                     | 6.8                 |                          | 1.6  |
| `neither-2`  | 22.4  | 13.5  | 6.5      |                     | 8.6                 |                          | 0.3  |

- Each moment counts once, so calls at the same time do not add up twice.
  When the model works while a tool runs, the moment counts for the model.
- Thinking is a part of the time of the model.
- The model needs 51 % of the time, and between 11 and 16 minutes in every run.
  So the runs mainly differ in how long they check their work.
- About 62 % of the time comes after the first run in a browser, so checking and fixing takes longer than building.
- Agents without tests write their own scripts, which compare the old and the new app in a browser.
- The longest single request to the model takes between 3.6 and 5.5 minutes in every run.
- Files, lint, type check, unit tests and the verify hook are the largest part of the rest.
- `no-tests-1` is not complete, because `claude -p` stopped its reviewer after 10 minutes.
  The table leaves out this wait, and `no-tests-3` replaces the run.
- The totals of the runs with small letters match the ones that Claude Code recorded.
- The split between the e2e tests and own scripts is an estimate.
  It goes by the text of each command, and some commands do both.

### Scripts of the agents

Almost every run wrote the same kinds of throwaway scripts, which drive a browser with Playwright.
The counts cover all 14 runs, and are minimums because they come from a search in the logs.

| Script                                                                      | Runs     | Covered by the project                  |
| --------------------------------------------------------------------------- | -------- | --------------------------------------- |
| Speed of the old and the new app, on a slowed-down processor                | 14 of 14 | No                                      |
| Same steps in the old and the new app, comparing content, focus and storage | 11 of 14 | Only what the e2e tests check           |
| Warnings of the framework on the dev server                                 | 11 of 14 | No, because the e2e tests use the build |
| Update from the old to the new version, and offline use                     | 4 of 14  | Yes, by `e2e/offline.spec.ts`           |

- Only runs without tests wrote the last kind.
- The scripts of a run have about 3,000 to 30,000 characters, so writing them once costs less than $0.20.
  Running and correcting them takes more, as the column "Own browser scripts" in the section "Time" shows.
- A script for the speed is useful for every change, because `AGENTS.md` asks to watch the speed.
- The other two only pay off for another migration or a large refactoring.

### Permission checks of auto mode

- Auto mode checked nearly all Bash commands, 535 in the 9 new runs, and even those that only read.
- The runs waited 4 to 47 seconds for the start of a command while nothing else happened, about 1 % of the time.
  The start is only logged for half of the calls, so the real share can be up to about 2 %.
- The checks add no tokens to the cost that Claude Code reports.
- Rules in the permissions would hardly help.
  94 % of the commands consist of several parts, and a rule only applies when it allows each part.
  Auto mode also ignores broad rules like `Bash(python3 *)`.
- 2 commands were refused by auto mode, and 3 by the fixed check for dangerous deletions.

### Tokens

|                   | Input, uncached | Cache write   | Cache read     | Output      | Total          |
| ----------------- | --------------- | ------------- | -------------- | ----------- | -------------- |
| React             | 74              | 527,401       | 8,573,569      | 107,637     | 9,208,681      |
| Vue               | 82              | 323,562       | 9,835,253      | 105,130     | 10,264,027     |
| Angular           | 56              | 338,410       | 6,451,072      | 109,964     | 6,899,502      |
| Solid             | 56              | 285,733       | 5,620,028      | 88,407      | 5,994,224      |
| Svelte            | 76              | 312,837       | 8,583,731      | 108,815     | 9,005,459      |
| **Five versions** | **344**         | **1,787,943** | **39,063,653** | **519,953** | **41,371,893** |
| Reviewer          | 16              | 294,177       | 1,047,781      | 26,345      | 1,368,319      |
| Coordination      | 90              | 208,146       | 5,202,867      | 53,249      | 5,464,352      |

Almost all input goes through the cache, because every call sends the whole conversation again.

### Estimated cost

|                      | Cache write | Cache read | Output     | Total      |
| -------------------- | ----------- | ---------- | ---------- | ---------- |
| React                | $2.64       | $1.71      | $2.15      | $6.50      |
| Vue                  | $1.62       | $1.97      | $2.10      | $5.69      |
| Angular              | $1.69       | $1.29      | $2.20      | $5.18      |
| Solid                | $1.43       | $1.12      | $1.77      | $4.32      |
| Svelte               | $1.56       | $1.72      | $2.18      | $5.46      |
| **Five versions**    | **$8.94**   | **$7.81**  | **$10.40** | **$27.15** |
| Reviewer             | $1.47       | $0.21      | $0.53      | $2.21      |
| Coordination         | $1.67       | $1.04      | $1.06      | $3.77      |
| **Whole experiment** | **$12.08**  | **$9.06**  | **$11.99** | **$33.13** |

- Uncached input costs less than $0.01 in total, so it has no column.
- The numbers are the [list prices](https://platform.claude.com/docs/en/about-claude/pricing) of the API for Claude
  Opus 5.6.
  A million tokens cost $4 as input, $20 as output and $0.20 as cache read.
  A cache write costs $5 for 5 minutes, which the agents used, and $8 for one hour, which the coordination used.
- With a subscription, the real bill is different.
- The token counts come from the logs of Claude Code.
  Web searches and small helper calls of Claude Code are not included.
- Coordination covers the main session up to the comparison, with the preparation, the checks and the measurements.

## Limits

- Each framework except Vue had one attempt, so time, cost and quality also depend on chance.
  The focus defect of React and the large files of Solid come from how these versions were written.
- The agents were not supposed to know about the other versions.
  Claude Code copied the prompt of the user into every agent, so they did know.
  Their logs show no sign that they looked at another version.
- Nothing was tested on real phones, in other browsers or with a screen reader.
  Screen readers may announce less than before, because more elements stay in place.

## Further experiments

These runs repeat the migration to Vue, because Vue is the first choice among the frameworks.
They ran on 2026-12-31, one after the other.
The section "Code quality" rates their code.

| Run      | Tests in the repository | Setup for agents | Question                                                    |
| -------- | ----------------------- | ---------------- | ----------------------------------------------------------- |
| Control  | yes                     | yes              | How much do two equal runs differ?                          |
| No tests | no                      | yes              | How much is migrated correctly, and why does the rest fail? |
| No setup | yes                     | no               | What do `AGENTS.md`, the skills and hooks bring?            |
| Neither  | no                      | no               | Can the tests or the setup make up for each other?          |

The control is needed, because the first Vue version was built by a subagent that knew about the other versions.
Each run happens at least twice.

### Results of the runs

The app of each run is a patch in `experiments/ui-frameworks/runs/`, next to the final report of its agent.

| Run          | Log cost | Until the first check | Time   | Model calls | Tool calls | Errors | Hidden e2e tests failed | Real defects |
| ------------ | -------- | --------------------- | ------ | ----------- | ---------- | ------ | ----------------------- | ------------ |
| `control-1`  | $7.14    | $3.62                 | 26 min | 34          | 72         | 2      | 0 of 160                | 0            |
| `control-2`  | $8.66    | $4.31                 | 32 min | 51          | 94         | 2      | 0 of 160                | 0            |
| `no-tests-2` | $6.55    | $3.88                 | 33 min | 35          | 69         | 2      | 5 of 160                | 1            |
| `no-tests-3` | $7.30    | $3.85                 | 34 min | 39          | 75         | 2      | 5 of 160                | 0            |
| `no-setup-1` | $7.38    | $4.30                 | 29 min | 41          | 74         | 5      | 0 of 160                | 3            |
| `no-setup-2` | $6.37    | $3.93                 | 27 min | 30          | 56         | 3      | 0 of 160                | 1            |
| `neither-1`  | $5.70    | $3.93                 | 23 min | 27          | 57         | 6      | 6 of 160                | 0            |
| `neither-2`  | $4.91    | $3.36                 | 22 min | 20          | 37         | 0      | 5 of 160                | 1            |

- **All runs migrated the whole app.**
  None of them has a serious defect.
- **Fewer tests did not lead to clearly more defects.**
  Agents without tests wrote their own scripts, which compared the old and the new app step by step.
- **Runs with neither tests nor setup cost about $2.60 less than the control**, but one of them has a small defect.
  The two controls alone differ by $1.52.
  They also cost about $1.60 less than the runs that only miss one of both, which is hardly more than chance.
  Leaving out only the tests or only the setup saves about $1, which is no result.
- **The tests and the setup do not have to make up for each other here**, because the runs without both are not worse.
- The first check is the first run of tests or scripts in a browser.
  A third to a half of the cost comes after it.
- Without the setup, the agents still ran the whole test suite on their own, 7 and 8 times.
- The setup makes the first request 2,400 to 2,800 tokens larger.
- The new versions have 2,760 to 2,875 lines and 50 to 61 files, so their size does not depend on the kind of run.
- With two runs of each kind, only large differences count.
  The app is also small, and its old code is clean and has comments that explain why.

`no-tests-1` is not in the table, because its reviewer was stopped.
It cost $7.00, failed the same 5 tests as the other runs without tests, and has no real defect.

#### Failures of the hidden tests

None of the failures is a real defect.
After the tests were adapted in a copy, all but the picture passed.

| Failure                      | Runs                       | Cause                                                                            |
| ---------------------------- | -------------------------- | -------------------------------------------------------------------------------- |
| 3 tests of updates           | All without tests          | The tests replace the name of the app in `main.ts`, but it is in `routes.ts` now |
| Colors of the real cube      | All without tests          | The test reads the value of an option, but the user only sees its text           |
| Picture `wide.png`           | All without tests          | Chromium draws the text of three buttons slightly shifted                        |
| "Fertig" shakes              | `neither-1`                | Spaces around the text of the button                                             |
| 16 unit tests of `update.ts` | `no-tests-1`, `no-tests-2` | The module gives a `ref` of Vue instead of calling a function                    |

So five e2e tests rely on more than `docs/testing.md` allows.
The agents with tests fitted their code to them, for example by leaving the name in `main.ts`.

#### Real defects

The hidden tests found no real defect.
The agents with tests added 17 tests of their own, which all pass on `main`.
Run against every version, they found two.
The reviewer in `no-tests-3` found the third one, and a comparison with `main` showed which versions have it.

| Defect                                                             | Runs                                                             | Reason                                                       | What would have prevented it                |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------- |
| A screen reader does not announce "Daten kopieren" again           | `no-tests-2`, `no-setup-1`, `neither-2`, the first five versions | Caused by the framework, which does not update an equal text | An e2e test, or a comment in `about.ts`     |
| On a small phone, a kept cube opens with its pictures out of sight | `no-setup-1`                                                     | Rebuilt wrongly, because it only scrolls after a turn        | An e2e test                                 |
| The cube stops in the wrong position after a swipe to the side     | `no-setup-1`, `no-setup-2`, `vue-first`, `svelte-first`          | Caused by the framework, which updates the arrow later       | An e2e test, or a comment in `cube-view.ts` |

- The agents whose final versions have these defects did not report them.
- All three are small, but they show that the e2e tests have gaps.
  The 17 tests can close the first two, and several of them check the same.
  No test covers the third one yet.
- "Mischen" during a turn is not counted here, because `main` has the same defect.
- More defects can exist that no test looks for.

#### Tests and reviewers

- **The reviewer seems to be the most useful part of the setup.**
  In the four complete runs with a reviewer, it found three real regressions that the agent had missed.
  All three were fixed.
- Those four runs ended with one known defect, and the four runs without a reviewer with five.
- A reviewer cost $1.32 to $1.58, about 19 % of its run.
- **The existing tests failed rarely.**
  In each run with tests, the logs show the same failed picture test once.
  Only `no-setup-2` shows one more, a test of the camera.
  The tests may still have helped, because the agents read them while they built the app.
- The output of the e2e tests is 7 to 10 % of all tool output in these runs.
- The runs also differ in other ways, so this is a hint and no proof.

#### Differences from the plan

- `bwrap` also hides `~/experiments`, the history of the prompts and the logs of all other projects.
  The command in the section "Common setup" leaves them readable.
- The definitions of the agents name Opus instead of Sonnet, so that all agents use the same model.
  All runs use the effort `medium`, like the first Vue version.
- `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` is set.
  Otherwise `claude -p` stops a background agent after 10 minutes, which happened in `no-tests-1`.
  `no-tests-3` replaces that run.
- `control-1` ran without this variable, but its reviewer finished in time.
- The brief says that the user cannot answer questions, and forbids looking at the public repository.
- The safety checks of Claude Code blocked single commands.
  `neither-1` could therefore not check the service worker in a browser.
- No log shows a sign that an agent found the hidden files.
- The cost comes from the tokens in the logs.
  Claude Code itself reports $0.18 more for `no-setup-1` and $0.02 more for `control-2`.

### Common setup

- Each run starts from `6488dad`, like the first Vue version.
- It gets a new repository with a single commit, in a folder outside of `/workspace`, for example
  `~/experiments/vue`.
  A worktree is not enough, because it shares the history and all branches with the main checkout.
  Claude Code also reads the `AGENTS.md` of all folders above, so a worktree below `/workspace` would still find ours.
- `git archive 6488dad` fills the folder.
  Then the files are removed, and `git init` and the first commit follow.
  There is no remote.
- `bwrap` hides the main checkout and the logs of earlier sessions.
- The agent is the main session and gets the brief as its prompt, so no words of the user leak into it.
- All runs use the same model, effort, permissions and version of Claude Code.
- The brief is the one of the first Vue version, without the sentences that do not fit the run.
  All briefs are in `experiments/ui-frameworks/briefs/`.
- Afterwards, the result is checked with the e2e tests of `0fcb467`, the unit tests and the quality rules above.
- The log is searched for signs that the agent found the hidden files, for example in the public repository on GitHub.

This starts a run:

```sh
bwrap --dev-bind / / --tmpfs /workspace --tmpfs "$CLAUDE_CONFIG_DIR/projects/-workspace" \
  --die-with-parent --chdir ~/experiments/vue \
  claude -p --model claude-opus-5-6 --permission-mode auto --output-format json "$(cat ~/experiments/brief.md)"
```

Short trials in the dev container showed that Claude Code works this way, and that both folders are empty for it.
`AGENTS.md` and the hooks of a project also work with `claude -p` in a new folder.

### Token usage

Every run records its tokens, to show how the tests and the setup affect the efficiency of the agent.

| Value                                                       | What it shows                                                   |
| ----------------------------------------------------------- | --------------------------------------------------------------- |
| Uncached input, cache write, cache read and output          | The same columns as in the section "Tokens"                     |
| Cost at list prices                                         | One number for all kinds of tokens                              |
| Model calls and working time                                | Whether the agent needs more steps, or only longer ones         |
| Tool calls, by tool, and how many failed                    | How the agent works, and how often it has to try again          |
| Input of the first model call                               | The fixed size of the setup, which every later call sends again |
| Output of tests, checks and hooks in the log, in characters | How much the safety net adds to the conversation                |
| Cost and calls up to the first complete version             | What building costs, and what checking and fixing costs         |

- Tokens and tool calls come from the log of the session and all logs in its folder `subagents/`, also of subagents that
  were started by other subagents.
  Each agent is listed on its own and in the sum.
- One model call can fill several lines of the log, so each message ID and each tool call ID counts once.
- Tool call errors are the results with `is_error`.
  Each one is listed with its cause, because some are harmless and a refusal by the verify hook is wanted.
- The number of subagent logs has to match the number of started agents.
- The JSON that `claude -p` prints at the end has the total cost and the tokens per model, as a cross-check.
- The first complete version is the first time that the build works and no old view is left.
- The model, its prices and the lifetime of the cache are the same in all runs.
  `claude -p` stores the cache for one hour, and the first Vue version used the cheaper 5 minutes.
  So its cost of $5.69 would be about $6.66 here, and only the control is a fair comparison.
- The logs are not in the repository, because they contain personal data.

The table of results shows the cost next to the hidden tests that pass and the number of real defects.
A run is only more efficient when it is cheaper without more defects.
Otherwise the result names both, for example "$2 less, but 4 more defects".
The two runs of the same kind show how much the cost varies by chance.
A smaller difference between two kinds is no result.

### Vue without known tests

The agent does not know the existing tests, but may write its own.

- Remove `e2e/`, `tests/`, `test-data/`, `docs/testing.md`, `playwright.config.ts`, `scripts/coverage.ts`,
  `scripts/e2e-lock.ts`, `tsconfig.e2e.json` and `tsconfig.tests.json`.
- Remove the pictures in `docs/`, because they are the expected results of `e2e/screenshots.spec.ts`.
- Remove what refers to them in `package.json`, `tsconfig.json`, `vite.config.ts`, `README.md`, `AGENTS.md`,
  `.github/`, the skills and the agents.
- Let `npm run test:all` only run `check:static`, so that the verify hook still works.
- Keep `@playwright/test`, because the skill `explore-app` needs its command line.
- Keep each `data-testid` in `src/`, but do not mention it in the brief.
- Say in the brief that there are no tests.
  Look, behaviour, addresses and stored data have to stay the same, also for the keyboard and screen readers.
- Do not tell the agent that hidden tests will check its work.
  Neither the brief nor the files may hint at them.

The hidden tests are the e2e tests of `0fcb467` and the unit tests.
They run only after the agent has finished, and the agent gets no chance to fix anything.
The evaluation has three steps:

1. **Count what works.**
   The first number is the share of hidden tests that pass, in total and for each spec file.
   The control and `main` run with the same tests for comparison.
2. **Find the defects behind the failures.**
   One defect can fail many tests, and a test that stops early can hide a second defect.
   So each failure is reproduced in the browser, and failures with the same cause are put together.
   When only a `data-testid` is missing, it is added to a copy, and the tests run again.
   Each cause is a real defect, a harmless difference or a test that relies on too much.
   The number of real defects is the main result.
3. **Find out why each defect happened.**
   The log of the agent and the old code show which of these reasons fits:

| Reason                  | Sign                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------- |
| Not read                | The agent never opened the code with this behaviour                                |
| Overlooked              | It read the code, but never mentions the behaviour                                 |
| Rebuilt wrongly         | It meant to keep the behaviour, but the new code does something else               |
| Caused by Vue           | The code looks right, but Vue updates the page at another time or in another order |
| Accepted                | It noticed the difference, and left it or reported it                              |
| Not visible in the code | Neither the old code nor a comment tells why the behaviour matters                 |

For each defect, the result also names what would have prevented it, for example a comment, a unit test or a look at the
running app.
It also says whether the agent wrote tests of its own, and whether they cover the place.

### Vue without the setup for agents

The agent gets the code, the tests and the brief, but none of our rules and helpers.

- Remove `AGENTS.md`, `.claude/`, `.playwright/`, `scripts/verify-hook.ts`, `scripts/notify.sh` and
  `tests/verify-hook.test.ts`.
- Remove the sentence about `AGENTS.md` from `README.md`, and all references to rules and skills from the brief.
- Keep `docs/testing.md`, the linter, the formatter and the strict compiler options, because they also serve people.
- Start `claude` with `--safe-mode`.
  It turns off `AGENTS.md`, skills, hooks, own agents, plugins and MCP servers.
  The login and the built-in tools stay.
  A trial showed that it ignores an `AGENTS.md` and a hook in the folder.
  `--bare` does not work here, because it does not read the login of the subscription.
- Add `--disallowedTools "Bash(npx playwright cli *)"`.
  The command line of Playwright is a part of `@playwright/test`, so it cannot be removed without the e2e tests.
  A trial showed that the rule blocks the command, but the agent could get around it.
  So the log has to show that it did not.

The brief has to name the requirements that are otherwise only in `AGENTS.md`, like the CSP and the supported browsers.
Otherwise the run would measure missing requirements instead of the missing setup.
The results to compare are the quality, the defects, the token usage, and whether the agent ran all tests on its own.

### Vue without tests and setup

This run combines the changes of the two runs above.

- Remove the files of both lists, and start `claude` with `--safe-mode`.
- Remove `@playwright/test` as well, because neither tests nor a skill need it.
  The rule against its command line stays, because `npx` could download it.
- The brief names the requirements from `AGENTS.md`, and says that there are no tests.
- The evaluation is the same as for the run without tests.

When this run has clearly more defects than the two others together, the tests and the setup make up for each other.
With two runs of each kind, only large differences count.

## Prompt

The prompt of the user, word for word:

```text
for the sake of experiment: lets create different frontend implementations of the app (aka migrate it from the custom no-frontend code): react, vue, angular, solid, svelte (all with latest versions and typescript support, for ts7, using a content-mapper even if in alpha is fine to avoid having to use ts 6 and downgrade or use 6 and 7 in parallel). each solution should live in a separate worktree / branch. delegate the work to subagents, you only coordinate. the agents should not be aware that other solutions are built in parallel (if running in parallel causes too much trouble, stop the experiment, lets resolve the issues and then either run sequential or in parallel again). e2e tests may only be adjusted in case they do not make any sense with the given new technology. if new ones whould create a better safetnet for the new technology, that is allowed, too. once they are done: compare the solutions - how much code before and after, code quality, performance (build, runtime), complexity, tokens and time needed to create solution, and what else you deem relevant for comparisson.
```

The user then decided:

- The agents run one after the other.
- All of them use Opus.
- Angular uses the Oxc compiler with TypeScript 7 only.
- Each version is committed to its own local branch, without a push.
- The experiment goes on although the agents know about the other versions.

### Brief of the agents

Every agent got the same brief.
Only the name of the framework and the point about its versions and its type check differed.
This is a summary:

- Build the user interface with the framework, the way an experienced developer of it would write it today.
  The app looks and behaves exactly as before.
- Turn everything that builds page elements into components with declarative state, and delete the code this replaces.
- Leave the logic modules, the drawing of the cube, the texts and the look as they are.
- Add no router and no library for state or components.
- Keep the CSP, the strict compiler options and the minimums of the coverage.
- Treat the e2e tests as the safety net, and give a reason for each change to them.
- Report the structure, the changed tests, the workarounds and every difference in behaviour.
