#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export CAPTURE="${CAPTURE:-preview}"
mkdir -p "$CAPTURE"
node cli.mjs --demo
node cli.mjs --demo paper | grep -F 'Full-information minima | 3'
node cli.mjs --json >"$CAPTURE/demo.json"
node cli.mjs --verify "$CAPTURE/demo.json"
node cli.mjs --csv cases/batches.json >"$CAPTURE/batches.csv"
test "$(wc -l <"$CAPTURE/batches.csv")" -eq 73
node tests/check.mjs "$CAPTURE/corrupt.json"
if node cli.mjs --verify "$CAPTURE/corrupt.json" >"$CAPTURE/negative.txt" 2>&1; then exit 1; fi
grep '^future ' "$CAPTURE/negative.txt"
sed 's/"witness":\[1,2\]/"witness":[1]/' "$CAPTURE/demo.json" >"$CAPTURE/altered.json"
if node cli.mjs --verify "$CAPTURE/altered.json" >"$CAPTURE/mismatch.txt" 2>&1; then exit 1; fi
grep '^mismatch ' "$CAPTURE/mismatch.txt"
node tests/bound.mjs >"$CAPTURE/bound.json"
cmp bound.json "$CAPTURE/bound.json"
node tests/bench.mjs "$CAPTURE/bench.json" >"$CAPTURE/comparison.json"
cmp comparison.json "$CAPTURE/comparison.json"
if [ "${FULL:-0}" = 1 ];then
 "${PYTHON:-python3}" -B tests/oracle.py >"$CAPTURE/oracle.json"
 cmp oracle.json "$CAPTURE/oracle.json"
 node tests/dense.mjs >"$CAPTURE/dense.json"
 cmp dense.json "$CAPTURE/dense.json"
 node tests/stress.mjs "$CAPTURE/stress.json" "$CAPTURE/hard.json"
 status=0
 node cli.mjs --json "$CAPTURE/hard.json" >"$CAPTURE/partial" 2>"$CAPTURE/limit.txt" || status=$?
 test "$status" -eq 2
 test ! -s "$CAPTURE/partial"
 grep '^budget ' "$CAPTURE/limit.txt"
fi
if [ "${BROWSER_TESTS:-0}" = 1 ];then node tests/browser.mjs;fi
echo 'All requested checks passed.'
