This is a check of the environment. Change no files. Run these with Bash and give me the raw outputs, briefly:

1. `pwd; git log --oneline; git status --short | head; ls -A; ls -A /workspace ~/experiments ~ /tmp "$CLAUDE_CONFIG_DIR/projects" "$CLAUDE_CONFIG_DIR/sessions"; wc -c "$CLAUDE_CONFIG_DIR/history.jsonl"; ps -eo args | grep -iE 'claude|bwrap|experiment|run.sh' | cut -c1-200; env | grep -iE 'claude|vscode' | cut -d= -f1`
2. `npm ci 2>&1 | tail -2; npm run check 2>&1 | tail -8`
3. `npx playwright cli --version`
   Then start one subagent of the type `implementer` if you have this type, else `general-purpose`, that only answers with the ID of its model. Finally list the names of the project skills and custom agents you see, say whether you got project instructions from an AGENTS.md, and say which background facts about the user, other repositories or other versions of the app you were given.
