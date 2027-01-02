# Review: how good is the code of these versions?

An app teaches children to solve the magic cube. Its user interface was built several times, with the same look and behaviour: once by hand without a framework, and with different frameworks. Several versions use the same framework. `versions/<letter>/` has the code of each version, and `measurements.md` has facts about it that tools have measured. The texts of the app are German.

Rate the maintainability of each version. You are independent: nobody tells you which version is expected to be good, and the letters say nothing. Change nothing in `versions/`, and use no network.

## What to read

Read these four parts of every version completely, with the modules of the user interface that they use. Do not skip versions or read later ones less carefully.

1. Painting a real cube ("Mein Würfel", the part where the user paints the fields)
2. The panel of the game, with its tips, moves and buttons ("Spielen", and the same game in the exercises)
3. The "Merkzettel" (the sheet with all tricks, and its examples to try out)
4. The change of views (addresses, focus, and what ends when a view is left)

The logic modules without a user interface (`cube.ts`, `solver.ts`, `guide.ts`, `lessons.ts`, `texts.ts`, `renderer.ts` and similar) are practically the same everywhere and do not count.

Read the versions in exactly this order: ORDER

After each version, add its ratings to `ratings.json` before you open the next one. When you are done with all of them, compare them once and correct ratings that are not consistent with each other.

## Points

Each dimension gets 1 to 5 whole points. 2 and 4 are between the descriptions.

| Key           | Question                                                               | 1 point                             | 3 points                               | 5 points                                |
| ------------- | ---------------------------------------------------------------------- | ----------------------------------- | -------------------------------------- | --------------------------------------- |
| `change`      | How much has to be touched and understood for a typical change?        | Changes break other views           | Changes touch unrelated files          | A change goes into the obvious file     |
| `robustness`  | Does the app keep working when something unexpected happens?           | Survives at most 1 fault            | Survives 3 faults                      | Survives all, and no known defect       |
| `readability` | Does a developer who knows the framework understand a file on its own? | Only clear with several files open  | Clear, with some long or mixed parts   | Each file has one clear purpose         |
| `separation`  | Can the logic be tested without a page?                                | Rules of the game sit in components | Some rules need a page to be tested    | Components only show state              |
| `types`       | Does the type check find mistakes, also in templates?                  | Templates are unchecked             | Finds 3 probes, or has avoidable casts | Finds all probes, casts only at borders |
| `workarounds` | Does the code work with the framework instead of around it?            | Depends on timing or on internals   | Some, each with a reason in a comment  | None that a developer would question    |

- Judge by the customs of the framework that a version uses. For the version without a framework, judge by what is good practice without one.
- Use the full range where the code justifies it. Equal versions get equal points.
- Every rating names at least two places as `<file>:<line>`, one that speaks for the version and one against it, each with a few words.
- For `change`, think through these three changes: two buttons next to the cube that turn it, a counter of the turns in "Spielen", and a setting that turns off the confetti.
- The size of a number in the measurements is no verdict on its own, because frameworks need effects and timing to a different degree. It tells you where to look.

## Format of `ratings.json`

```json
{
  "A": {
    "change": { "points": 3, "for": "game.ts:12 ...", "against": "play.ts:30 ..." },
    "robustness": {},
    "readability": {},
    "separation": {},
    "types": {},
    "workarounds": {},
    "summary": "One or two sentences on what sets this version apart"
  }
}
```

It has to be valid JSON with all versions and all six keys. At the end, answer with the three best versions, the three weakest ones and the reasons, in a few sentences.
