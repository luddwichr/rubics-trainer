#!/bin/bash
cd ~/experiments/tools
for k in control no-tests no-setup neither; do RUN="$k probe2 probe.md" ./run.sh > ~/experiments/probe-$k.txt 2>&1 & done; wait
