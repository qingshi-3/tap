#!/bin/bash
# Run builds serially on one machine, in fresh temporary profiles.
set -eu
if [ "$#" -lt 3 ]; then
  echo "Usage: bash tools/perf-regression.sh <old dist> <new dist> <new result directory> [pairs]" >&2
  exit 2
fi
base=$1
candidate=$2
out=$3
pairs=${4:-3}
[[ $pairs =~ ^[1-9][0-9]*$ ]] || exit 2
mkdir "$out"
export PERF_QUALITY=${PERF_QUALITY:-high}
rate=${PERF_RATE:-4}
here=$(dirname "$0")
for ((i=1;i<=pairs;i++)); do
  order="old new"
  if ((i%2==0)); then order="new old"; fi
  for version in $order; do
    dir="$candidate"
    baseline=""
    if [ "$version" = old ]; then dir="$base"; baseline=1; fi
    PERF_BASELINE=$baseline node "$here/perf-run.cjs" "$dir" "$out/$i-$version" focus,packs,audio "$rate" 2
  done
done
status=0
for name in focus packs; do
  args=()
  for ((i=1;i<=pairs;i++)); do
    args+=("$out/$i-old/$name.json" "$out/$i-new/$name.json")
  done
  node "$here/perf-compare.cjs" "${args[@]}" > "$out/$name-comparison.json" || status=1
  cat "$out/$name-comparison.json"
done
node "$here/perf-run.cjs" "$candidate" "$out/functional" idle,menus,catalog,rounds,shop,reduced,expedition "$rate" 3
node "$here/perf-run.cjs" "$candidate" "$out/heap" memory,static "$rate" 12
exit "$status"
