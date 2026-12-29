#!/bin/sh
# Run from the game root. Each row is a full seeded trajectory.
set -eu
out=${1:-scratch/endless-repeat}
mkdir -p "$out"
for curve in original tuned; do
  name=$curve
  if [ "$curve" = original ]; then name=orig; fi
  node sim/endless.cjs "$curve" 4 1 35 > "$out/$name"
  node sim/endless.cjs "$curve" 4 5 50 '^(?!poison_carry)' > "$out/${name}2"
done
node sim/endless.cjs original 8 1 65 poison_carry > "$out/olddeep"
node sim/endless.cjs tuned 8 1 65 poison_carry > "$out/deep"
for variant in quarter cap soft cap80; do
  node sim/endless.cjs tuned 8 1 65 poison_carry "$variant" > "$out/$variant"
done
node sim/poison-story.cjs 8 > "$out/story"
node sim/poison-story.cjs 8 carry,lean,temper cap,quarter,soft > "$out/storyvariants"
node sim/poison-story.cjs 8 carry,lean,temper cap80 > "$out/story80"
node sim/report-endless.cjs "$out"
