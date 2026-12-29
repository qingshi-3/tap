#!/bin/bash
# One platform at a time. Use a fresh output directory and matching release builds.
set -eu
if [[ $# -lt 3 ]]; then
  echo 'Usage: bash tools/perf-combat.sh <old dist> <new dist> <results> [pairs]' >&2
  exit 2
fi
out=$3
count=${4:-3}
[[ $count =~ ^[1-9][0-9]*$ ]] || exit 2
mkdir "$out"
tool=$(dirname "$0")
export PERF_QUALITY=${PERF_QUALITY:-high}
rate=${PERF_RATE:-4}
mode=${PERF_COMBAT_MODE:-combat}
[[ $mode = combat || $mode = peak || $mode = frost ]] || exit 2
args=()
for ((n=1;n<=count;n++)); do
  order="old new"
  if ((n%2==0)); then order="new old"; fi
  for v in $order; do
    dir=$2
    baseline=''
    if [[ $v = old ]]; then dir=$1; baseline=1; fi
    PERF_BASELINE=$baseline node "$tool/perf-run.cjs" "$dir" "$out/$n-$v" "$mode" "$rate" 1
  done
  args+=("$out/$n-old/$mode.json" "$out/$n-new/$mode.json")
done
node "$tool/perf-run.cjs" "$2" "$out/controls" controls 1 1
status=0
node "$tool/perf-compare.cjs" "${args[@]}" > "$out/comparison.json" || status=$?
cat "$out/comparison.json"
exit "$status"
