#!/bin/bash
# review.sh <n>: one reviewer in its own sandbox
i=$1; Q=$HOME/experiments/quality; R=$Q/reviews/$i; C=$CLAUDE_CONFIG_DIR; W=$HOME/wuerfelmaus; mkdir -p $R/{hidden,tmp,projects} "$W"; touch $R/hidden/history.jsonl; model=$(cat $R/model)
args=(--dev-bind / / --tmpfs /workspace --bind "$R/app" "$W" --bind "$R/tmp" /tmp --bind "$R/projects" "$C/projects")
for d in file-history paste-cache plans sessions session-env shell-snapshots backups debug ide; do [ -d "$C/$d" ] && args+=(--tmpfs "$C/$d"); done
args+=(--bind "$R/hidden/history.jsonl" "$C/history.jsonl" --tmpfs "$HOME/experiments" --ro-bind /dev/null "$HOME/.devcontainer-state/experiment-logs.tar.gz" --die-with-parent --chdir "$W")
for x in $(compgen -e | grep -E '^(CLAUDE|VSCODE|GITHUB_|PORT$|DIST$|CI$)'); do case $x in CLAUDE_CONFIG_DIR|CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC) ;; *) unset "$x";; esac; done
export CLAUDE_CODE_SUBAGENT_MODEL=$model CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0
timeout 120m bwrap --args 9 claude -p --model $model --effort medium --permission-mode auto --output-format json --safe-mode --disallowedTools Agent WebFetch WebSearch < $R/brief.md > $R/result.json 2> $R/stderr.txt 9< <(printf '%s\0' "${args[@]}")
echo "review $i exit $?"; python3 - $R <<'P'
import json,sys
R=sys.argv[1]; d=json.load(open(R+'/result.json')); d=d[-1] if isinstance(d,list) else d
print('$%.2f'%d['total_cost_usd'],'error' if d.get('is_error') else 'ok',list(d.get('modelUsage',{})),(d.get('result') or '')[:200])
r=json.load(open(R+'/app/ratings.json')); K=('change','robustness','readability','separation','types','workarounds')
print('versions',len(r),'complete',all(isinstance(v.get(k),dict) and v[k].get('points') in range(1,6) and v[k].get('for') and v[k].get('against') for v in r.values() for k in K))
P
