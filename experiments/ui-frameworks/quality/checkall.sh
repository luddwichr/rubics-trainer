#!/bin/bash
# Checks every finished change session, two at a time
cd ~/experiments/quality
one() { r=$1; [ -e "check/$r.json" ] || [ -e "check/$r" ] && return; t=$(echo "$r" | cut -d- -f2); python3 check.py "$r" "runs/$r/app" "$t" >> check.log 2>&1 || echo "$r CHECK FAILED" >> check.log; }
export -f one
while :; do
  done=$(grep -c "ALL DONE" tasks.log)
  for e in runs/*/exit; do r=$(basename "$(dirname "$e")"); [ -e "check/$r.json" ] || [ -e "check/$r" ] || echo "$r"; done 2>/dev/null | grep -v '^\*$' | xargs -r -P 2 -I{} bash -c 'one {}'
  [ "$done" -gt 0 ] && break
  sleep 10
done
echo CHECKS DONE >> check.log
