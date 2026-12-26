---
name: implement-step
description: Workflow of the main session for an implementation step (a feature or change the user asks for) - clarify with the user, implement it directly or brief the implementer agent, have the reviewer agent review, decide on the findings, report.
---

# Implement a step

The main session writes the code itself when a handful of tool calls are enough.
It delegates to the `implementer` when the step is big enough to repay a fresh read of the code.
Examples are a new view or a change across several modules.
Steps 3 to 5 only apply when it delegates.
The `reviewer` judges the result either way, except for a change of a few lines.

Rules for every subagent of the session:

- Only one of main session and `implementer` edits at a time.
  Otherwise the verify hook of one would judge the half-done changes of the other.
  Read-only agents (`reviewer`, Explore) may run in parallel.
- Start an agent with `isolation: "worktree"` only when the user wants parallel work.
  It does not see uncommitted changes, so a `reviewer` never gets a worktree of its own.
  Check `git status` before you start an implementer there, because earlier steps may be uncommitted.
  An implementer in a worktree leaves its changes there uncommitted, and its report names the folder.
  Let the `reviewer` review that folder without `cd`.
  Then bring the changes into the main checkout as described under "Worktrees" in `AGENTS.md`.
- Use opus for judgment and sonnet for mechanical work, and pass it as `model` in the Agent call.
  Without it, the model of the agent's frontmatter applies (`implementer`: sonnet, `reviewer`: opus).

1. **Understand the step.** Read only as much of the code and the tests of the area as you need to brief it.
2. **Clarify with the user.** Every decision that affects the outcome (behaviour, words of the mouse, visual design,
   scope) is the user's.
   Ask with AskUserQuestion, and put a recommendation first.
   A call takes at most 4 questions, so ask the rest in another round.
   Don't delegate while a question is open.
3. **Brief.** The implementer knows `AGENTS.md`, but nothing of this conversation.
   Write:
   - the step and its goal
   - scope: what is in, what is explicitly out
   - the decisions taken with the user
   - acceptance criteria as behaviours, i.e. the tests to add or change
   - pointers: spec files, the modules involved
4. **Size and delegate.** Give the whole step to one implementer.
   Split it only into sizeable parts that each make sense alone and end with a green `npm run test:all`.
   Changes of the cube logic come before the views that need them.
   Use `model: opus` when a part changes the solver, the guide or the color recognition.
   Delegate the parts one after another in the background, and wait for the notification instead of polling.
5. **Open questions** of the implementer: ask the user, then continue the same implementer with SendMessage.
   It keeps its context.
6. **Review.** Start the `reviewer` agent with the step and its acceptance criteria.
   Leave out the implementer's summary, so that it judges the code on its own.
7. **Decide on the findings**: fix, skip (with reason) or ask the user where it touches a decision.
   Send the fixes to the same implementer with SendMessage, or make them yourself if you wrote the code.
   Review again only after non-trivial fixes.
   When a finding says that the app, tests or tools got slower and the cause is not obvious, start the `performance-analyst`.
   Nothing else may run meanwhile, because it would distort the timings.
   Tell the user what it looks into, and pass on its interim findings.
8. **Report** to the user: what changed, decisions taken on the way, the findings and what happened to them, new
   recordings
   to listen to, and anything open.
   Don't commit unless asked.
