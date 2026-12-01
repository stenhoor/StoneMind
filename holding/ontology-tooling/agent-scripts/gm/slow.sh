#!/bin/bash
cd /tmp/opencode/phase1/gm
sleep ${S0:-300}
for p in "$@"; do
  for try in 1 2 3; do
    ./get.sh "$p" >/dev/null
    if grep -q 'Take a break' "p_$p.html"; then echo "blocked $p $(date +%T)" >> log; sleep 330; else echo "ok $p $(wc -c < p_$p.txt) $(date +%T)" >> log; break; fi
  done
  sleep 25
done
echo DONE >> log
