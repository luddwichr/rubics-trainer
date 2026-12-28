---
name: worktree
description: How to work in a git worktree of this project and bring its changes into the main checkout. Load before you enter or create a worktree, when the session or subagent already runs in one, or before you take over changes from one.
---

# Work in a worktree

- Only work in a worktree when the user asks for it or the session already runs in one.
- Enter it with `claude --worktree`, the tool EnterWorktree or `isolation: "worktree"` of a subagent.
  After a plain `git worktree add`, the verify hook does not test it, because it follows the folder of the session.
- When you work in a worktree, NEVER edit files of the main checkout or of another worktree.
  This also covers shell commands that write there.
  Only the main session brings changes over, after it left the worktree, as described below.
- Run `npm ci` first, which takes a few seconds.
  Never link `node_modules`, because the verify hook keeps its state in there.
- A worktree starts from the last local commit.
  Uncommitted changes of the main checkout are missing, so tell the user when the task needs them.
- Each worktree has its own ports for `npm run dev`, `npm run serve` and the e2e tests, see `scripts/port.ts`.
- Look into another worktree with `git -C <folder>` and absolute paths, never with `cd`.
  The verify hook would take that folder for the one you work in.
- Run `npm run tts` in one worktree at a time, because all share the Python environment of the voice.
- Verify hooks of parallel agents slow each other down, so don't compare their times with other runs.
- Run `npm run test:all` yourself before you leave a worktree with ExitWorktree.
  The verify hook only checks the folder you are in when you stop.
- To bring uncommitted changes into the main checkout:
  1. Run `git add -A` in the worktree, and save `git diff --cached --binary HEAD` as a patch outside of it.
  2. Leave with ExitWorktree and keep the worktree.
     If you cannot leave, name the patch to the user and stop here.
  3. Run `git apply` with the patch in the main checkout, without `--3way`, which would stage the changes.
     If it fails, nothing was changed, so report the conflict to the user.
  4. If both sides changed texts, leave `src/app/clips.ts` out with `--exclude` and run `npm run tts` afterwards.
- Never remove a worktree that holds changes unless the user asks.
