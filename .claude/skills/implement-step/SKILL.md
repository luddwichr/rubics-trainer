---
name: implement-step
description: Workflow of the main session for an implementation step (a feature or change the user asks for) - clarify with the user, brief and delegate to the implementer agent, have the reviewer agent review, decide on the findings, report.
---

# Implement a step

The main session orchestrates; the `implementer` writes the code, the `reviewer` judges it. A change of a few lines is
done directly by the main session, without agents.

Rules for every subagent of the session:

- one editor at a time (main session or `implementer`): the verify hook of one would judge the half-done changes of the
  other. Read-only agents (`reviewer`, Explore) may run in parallel
- model: opus for judgment, sonnet for mechanical work. Pass it as `model` in the Agent call - without it the model of the
  agent's frontmatter applies (`implementer`: sonnet, `reviewer`: opus)

1. **Understand the step.** Read only as much of the code and the tests of the area as you need to brief it.
2. **Clarify with the user.** Every decision that affects the outcome (behaviour, words of the mouse, visual design,
   scope) is the user's: ask with AskUserQuestion, a recommendation first. At most 4 questions per call - ask the rest in
   another round. Don't delegate while a question is open.
3. **Brief.** The implementer knows `AGENTS.md`, nothing of this conversation. Write:
   - the step and its goal
   - scope: what is in, what is explicitly out
   - the decisions taken with the user
   - acceptance criteria as behaviours, i.e. the tests to add or change
   - pointers: spec files, the modules involved
4. **Size and delegate.** Split a brief with more than about 5 acceptance criteria into several implementer runs, each with
   a green `npm test` on its own; changes of the cube logic come before the views that need them. Use `model: opus` when a
   part changes the solver, the guide or the color recognition. Delegate the parts one after another in the background and
   wait for the notification, don't poll.
5. **Open questions** of the implementer: ask the user, then continue the same implementer with SendMessage (it keeps its
   context).
6. **Review.** Start the `reviewer` agent with the step and the acceptance criteria of the brief - not the implementer's
   summary, so it judges the code on its own.
7. **Decide on the findings**: fix, skip (with reason) or ask the user where it touches a decision. Send the fixes to the
   same implementer with SendMessage; review again only after non-trivial fixes.
8. **Report** to the user: what changed, decisions taken on the way, the findings and what happened to them, new
   recordings to listen to, anything open. Don't commit unless asked.
