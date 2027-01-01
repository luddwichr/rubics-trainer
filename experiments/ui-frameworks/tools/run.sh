#!/bin/bash
# RUN='<kind> <number> [prompt file]' run.sh, not as arguments, because the agent can see the list of processes: one isolated session. Everything it leaves is in ~/experiments/runs/<kind>-<number>
set -euo pipefail
set -- $RUN
unset RUN
kind=$1; name=$1-$2; prompt=${3:-$HOME/experiments/briefs/$kind.md}
R=$HOME/experiments/runs/$name; C=$CLAUDE_CONFIG_DIR; W=$HOME/wuerfelmaus
[ -e "$R" ] && { echo "$name exists already"; exit 1; }
python3 - <<'P' || exit 1
import sys
used={int(l.split()[1].split(':')[1],16) for f in('tcp','tcp6') for l in list(open('/proc/net/'+f))[1:] if l.split()[3]=='0A'}
hit=used&set(range(4174,4180))
if hit: print('ports of the app are in use:',hit); sys.exit(1)
P
mkdir -p "$R/hidden" "$R/tmp" "$R/projects" "$W"
python3 "$HOME/experiments/tools/prepare.py" "$kind" "$R/app" > "$R/prepare.log" 2>&1
( cd "$R/app" && git add -A && git commit -qm 'initial commit' )
cp "$prompt" "$R/brief.md"; touch "$R/hidden/history.jsonl"
args=(--dev-bind / / --tmpfs /workspace --bind "$R/app" "$W" --bind "$R/tmp" /tmp --bind "$R/projects" "$C/projects")
for d in file-history paste-cache plans sessions session-env shell-snapshots backups debug ide; do
  [ -d "$C/$d" ] && args+=(--tmpfs "$C/$d")
done
args+=(--bind "$R/hidden/history.jsonl" "$C/history.jsonl" --tmpfs "$HOME/experiments" --die-with-parent --chdir "$W")
flags=(-p --model claude-opus-5-6 --effort medium --permission-mode auto --output-format json)
case $kind in no-setup|neither) flags+=(--safe-mode --disallowedTools "Bash(npx playwright cli *)");; esac
# Nothing of the calling session or the editor may reach the run
for v in $(compgen -e | grep -E '^(CLAUDE|VSCODE|GITHUB_|PORT$|DIST$|CI$)'); do
  case $v in CLAUDE_CONFIG_DIR|CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC) ;; *) unset "$v";; esac
done
# Subagents use the same model, whatever the agent definitions say
export CLAUDE_CODE_SUBAGENT_MODEL=claude-opus-5-6
# Otherwise claude -p stops background agents, like a reviewer, 10 minutes after the last turn
export CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0
printf '%s\n' "${flags[@]}" > "$R/flags.txt"; claude --version > "$R/version.txt"
date +%s > "$R/start"
code=0
bwrap --args 9 claude "${flags[@]}" < "$R/brief.md" > "$R/result.json" 2> "$R/stderr.txt" 9< <(printf '%s\0' "${args[@]}") || code=$?
date +%s > "$R/end"; echo $code > "$R/exit"
( cd "$R/app" && git add -A -N . && git diff --stat HEAD | tail -1 )
python3 - "$R/result.json" "$name" "$code" <<'P'
import json,sys
try: d=json.load(open(sys.argv[1]))
except Exception as e: print(sys.argv[2],'no JSON',e); sys.exit(1)
if isinstance(d,list): d=d[-1]
print(sys.argv[2],'exit',sys.argv[3],{k:d.get(k) for k in('subtype','is_error','num_turns','total_cost_usd','duration_ms')},list(d.get('modelUsage',{})))
k=(d.get('subagent_stats') or {}).get('killed') or {}
if any(k.values()): print('INCOMPLETE: subagents were stopped',k)
print((d.get('result') or '')[:1500])
sys.exit(1 if d.get('is_error') else 0)
P
