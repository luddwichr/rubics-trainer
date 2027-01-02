#!/bin/bash
# task.sh <version> <task> <n> <port>: one agent builds one feature in a fresh copy of a version, in its own sandbox
set -uo pipefail
v=$1; t=$2; n=$3; port=$4; name=$v-$t-$n; Q=$HOME/experiments/quality; R=$Q/runs/$name; C=$CLAUDE_CONFIG_DIR; W=$HOME/wuerfelmaus
[ -e "$R/exit" ] && exit 0
[ -e "$R" ] && { echo "$name is half done"; exit 1; }
mkdir -p "$R/hidden" "$R/tmp" "$R/projects" "$W"
python3 "$Q/base.py" "$v" "$R/app" > "$R/prepare.log" 2>&1 || { echo "$name prepare failed"; exit 1; }
# Each copy has its own ports, but all share the lock for e2e tests
( cd "$R/app" && sed -i "s/^const CHECKOUT_PORT = .*/const CHECKOUT_PORT = $port/; s/^export const E2E_LOCK_PORT = .*/export const E2E_LOCK_PORT = 4177/" scripts/port.ts && grep -q "CHECKOUT_PORT = $port" scripts/port.ts && grep -q 'LOCK_PORT = 4177' scripts/port.ts && git add -A && git commit -q --amend --no-edit ) || { echo "$name ports failed"; exit 1; }
cp "$Q/briefs/$t.md" "$R/brief.md"; touch "$R/hidden/history.jsonl"
args=(--dev-bind / / --tmpfs /workspace --bind "$R/app" "$W" --bind "$R/tmp" /tmp --bind "$R/projects" "$C/projects")
for d in file-history paste-cache plans sessions session-env shell-snapshots backups debug ide; do [ -d "$C/$d" ] && args+=(--tmpfs "$C/$d"); done
args+=(--bind "$R/hidden/history.jsonl" "$C/history.jsonl" --tmpfs "$HOME/experiments" --ro-bind /dev/null "$HOME/.devcontainer-state/experiment-logs.tar.gz" --die-with-parent --chdir "$W")
for x in $(compgen -e | grep -E '^(CLAUDE|VSCODE|GITHUB_|PORT$|DIST$|CI$)'); do case $x in CLAUDE_CONFIG_DIR|CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC) ;; *) unset "$x";; esac; done
export CLAUDE_CODE_SUBAGENT_MODEL=claude-opus-5-6 CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0
date +%s > "$R/start"; code=0
timeout 90m bwrap --args 9 claude -p --model claude-opus-5-6 --effort medium --permission-mode auto --output-format json --safe-mode --disallowedTools "Bash(npx playwright cli *)" < "$R/brief.md" > "$R/result.json" 2> "$R/stderr.txt" 9< <(printf '%s\0' "${args[@]}") || code=$?
date +%s > "$R/end"
for m in $(grep -l "quality/runs/$name/app" /proc/[0-9]*/mountinfo 2>/dev/null); do p=${m#/proc/}; kill "${p%/mountinfo}" 2>/dev/null; done
( cd "$R/app" && git add -A -N . )
python3 - "$R" "$name" "$code" <<'P'
import json,sys
R,name,code=sys.argv[1:]
try:
    d=json.load(open(R+'/result.json')); d=d[-1] if isinstance(d,list) else d
    print(name,'exit',code,'error' if d.get('is_error') else 'ok','$%.2f'%d['total_cost_usd'],flush=True)
    if d.get('is_error'): print('  ',str(d.get('result'))[:300]); sys.exit(1)
except Exception as e: print(name,'NO JSON',code,e,open(R+'/stderr.txt').read()[:300]); sys.exit(1)
open(R+'/exit','w').write(code)
P
