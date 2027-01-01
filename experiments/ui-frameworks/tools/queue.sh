#!/bin/bash
# Runs the lines of queue.txt one after the other, and stops at the first run that fails
cd ~/experiments/tools
while read -r line; do
  [ -z "$line" ] && continue
  name=${line/ /-}
  [ -e ~/experiments/runs/$name/exit ] && continue
  echo "$(date +%T) start $name"
  RUN="$line" timeout 3h ./run.sh < /dev/null; code=$?
  # Servers that the agent left behind, recognized by the folder that only this run has mounted
  for m in $(grep -l "runs/$name/app" /proc/[0-9]*/mountinfo 2>/dev/null); do p=${m#/proc/}; kill "${p%/mountinfo}" 2>/dev/null; done
  sleep 5
  echo "$(date +%T) end $name code $code"
  [ $code -ne 0 ] && { echo "QUEUE STOPPED at $name"; exit 1; }
done < queue.txt
echo "QUEUE DONE"
