# Setup and runs of the UI framework comparison

[docs/ui-framework-comparison-experiment.md](../../docs/ui-framework-comparison-experiment.md) has the results.
This folder has all versions of the app that the agents built, and what is needed to repeat the later runs with Vue.
The scripts are kept as they were used, so the project does not check them.

## Versions

Every version is a patch in `runs/`, next to the final report of its agent.
All of them start from `6488dad`.

| Patch                                                | Version                                                |
| ---------------------------------------------------- | ------------------------------------------------------ |
| `<framework>-first`                                  | The first version with each framework, from 2026-12-29 |
| `control-*`, `no-tests-*`, `no-setup-*`, `neither-*` | The later versions with Vue, from 2026-12-31           |

This builds the app of a first version in a new folder:

```sh
git init -q ~/react-first
git archive 6488dad | tar -x -C ~/react-first
git -C ~/react-first apply --whitespace=nowarn "$PWD/experiments/ui-frameworks/runs/react-first.patch"
```

The later versions start from files that differ for each kind of run, and `prepare.py` creates them:

```sh
python3 experiments/ui-frameworks/tools/prepare.py no-tests ~/no-tests-2
git -C ~/no-tests-2 apply --whitespace=nowarn "$PWD/experiments/ui-frameworks/runs/no-tests-2.patch"
```

`prepare.py` reads `6488dad` from the repository in `/workspace`.
In both folders, `npm ci` and `npm run dev` start the app.

## Files

| Path                        | Content                                                              |
| --------------------------- | -------------------------------------------------------------------- |
| `briefs/first-vue.md`       | The brief of the first version with Vue                              |
| `briefs/<kind>.md`          | The brief of each kind of run                                        |
| `runs/<run>.patch`          | What the agent changed                                               |
| `runs/<run>.report.md`      | The final report of the agent                                        |
| `results/hidden-tests.json` | The hidden tests that failed, for each version before any adaptation |
| `results/cross.txt`         | The tests that agents added, run against `main` and the Vue versions |
| `results/times.json`        | Where the time of each run went, in seconds                          |

The folder `quality/` has the measurement of the code quality:

| Path               | Content                                                                              |
| ------------------ | ------------------------------------------------------------------------------------ |
| `points.md`        | The brief of the reviewers, with the meaning of the points                           |
| `reviews/<n>.json` | All ratings of a reviewer, with the places in the code                               |
| `results/`         | The combined ratings and all measurements, and which letter stands for which version |
| `briefs/`          | The three features of the change tasks                                               |
| `hidden-tests/`    | The e2e tests that decide whether a feature works                                    |
| `changes/`         | What each change session changed, without pictures                                   |

`no-tests-1` is incomplete, because its reviewer was stopped.
`no-tests-3` replaces it.

## Scripts

The scripts expect this folder in `~/experiments`, and write `runs/<run>/` and `eval/<name>/` there.
They need the dev container with `bwrap`, and a login of Claude Code.

| Script                                 | Purpose                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| `prepare.py`                           | Creates the folder of a run, and removes the tests or the setup                    |
| `run.sh`                               | Runs one agent in its sandbox                                                      |
| `queue.sh`                             | Runs the lines of `queue.txt` one after the other                                  |
| `probes.sh`                            | Checks with `probe.md` what an agent can see in the sandbox                        |
| `hidden.py`                            | Runs the tests of `0fcb467` against a version                                      |
| `adapted.py`                           | Repeats them without the parts that rely on internals of the app                   |
| `cross.py`                             | Runs the tests that agents added against other versions                            |
| `size.py`                              | Counts lines and files                                                             |
| `tokens.py`, `times.py` and `waits.py` | Read tokens, times and the waiting for permission checks from the logs             |
| `look.mts`, with `look-start.json`     | Builds all versions, and compares the cube after two swipes with `main`            |
| `insights.py`                          | Reads the reports of the reviewers, failed tests and sizes of output from the logs |
| `agent-compare.mjs`, `agent-speed.mjs` | Scripts of two agents that compare the old and the new app                         |

The scripts in `quality/` expect that folder in `~/experiments/quality`:

| Script                                    | Purpose                                                    |
| ----------------------------------------- | ---------------------------------------------------------- |
| `base.py`, `task.sh` with `tasks.txt`     | Run the change sessions                                    |
| `check.py`, `checkall.sh`, `tally.py`     | Check their results with the hidden tests, and sum them up |
| `review.py`, `review.sh`, `ratings.py`    | Run the reviewers, and combine their ratings               |
| `metrics.py`, `deps.mjs`, `typeprobes.py` | Measure the code, the dependencies and the type check      |
| `faults.mts`, `mix.mts`                   | Provoke faults in the builds of `look.mts`                 |

The logs of the sessions are not in the repository, because they contain personal data.
So `tokens.py`, `times.py`, `waits.py`, `insights.py` and `tally.py` only work with new runs, and `times.py` also expects the logs of the first five versions.
