---
name: prose-style
description: House writing style for every piece of natural-language prose in this repo. Load before writing or editing code comments, Markdown docs, the README or a commit message.
---

# Writing style for comments, docs and commit messages

These rules apply to every piece of natural-language prose in this repo.
That covers code comments, Markdown docs, the README and commit messages.
Follow them by default.

They do not apply to the German texts of Pippa and the raven.
Those follow "Words and recordings" in `AGENTS.md`, and every change to them needs a new recording.

## Short sentences, one per line

- Write short, expressive sentences.
  Prefer several plain sentences over one long compound sentence.
- Put **one sentence per line**.
  Start a new line at every sentence boundary.
- Only wrap a sentence across lines when it exceeds 120 characters, the `printWidth` of oxfmt.
  - Do not wrap at ~80 characters.
    Otherwise comments span many lines and are harder to read on a larger screen.
  - The character budget includes the comment prefix and any indentation.

## Avoid AI speak

- Do **not** use em-dashes to join or interrupt clauses.
  Replace them with a comma, with a connective such as "because", "so", "which" or "since", or by splitting into a new
  sentence.
- Do **not** use a semicolon to join two independent clauses.
  Split them into two sentences.
- Avoid the parenthetical-aside habit.
  Promote the aside to its own sentence when it carries real information, and delete it when it does not.
- State what something is or does directly, without contrasting it with a claim that nobody made.

## Delete comments that earn nothing

- If a comment only restates what the code and its tests already say, delete it rather than rewording it.
- Try hard to make the code less surprising or more self-explanatory instead of adding a comment.
  If the code is self-explanatory, delete the comment.
- Do **not** use separator bars such as `// ------` or `// ======` to group code.
  Use blank lines and real structure instead.
  If a block genuinely needs a heading, write a plain sentence.
- Prefer comments on functions and code blocks over module comments.

## Describe the present, not the history

- Explain **why the code is the way it is now**.
  Do not narrate how it used to be, the git history is the place for that.
- Drop phrases like "used to", "previously", "this replaced", "the old behaviour" and "regression test for X".
- Do not cite section numbers of documents, because they go stale silently.
  Reference a **file** or a **symbol** instead, or restate the reasoning inline.
- Cross-references to stable files are fine, for example `see e2e/layout.spec.ts` or `see src/app/texts.ts`.

## Markdown specifics

- In tables, keep cell text short.
  A table cell is the one place where splitting into several sentences reads worse than tightening the wording, so
  tighten instead.
- Headings are noun phrases without trailing punctuation.

## Writing density

Mannered prose substitutes metaphor and flourish for direct statement.
Instead of "a parameter worth varying", the mannered writer produces "a dial worth turning".
Instead of "this point still matters", they write "this point earns its keep".
The phrases exist to display the writer, not to convey the idea, and readers can tell.
That is why mannered prose irritates: it makes the reader work harder so the writer can perform.
It is also imprecise.
Metaphors drag in connotations the writer did not choose and cannot control.
The fix is to say what you mean.
When a literal phrase is available, use it.
