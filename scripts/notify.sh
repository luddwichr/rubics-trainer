#!/bin/sh
# Runs on the host, outside the dev container, and shows what scripts/verify-hook.ts writes as notifications.
# The container cannot reach the desktop, but both see the project folder.
dir="$(dirname "$0")/../node_modules/.cache/verify-hook"
mkdir -p "$dir"
touch "$dir/notifications"
tail -n 0 -F "$dir/notifications" 2>/dev/null | while IFS= read -r text; do
  notify-send -- 'Claude Code' "$text"
done
