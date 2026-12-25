#!/bin/sh
# Host tests and simulator: sh test/run.sh [outdir-for-screens]
set -e
cd "$(dirname "$0")"
OUT=$(mktemp -d)
g++ -std=c++17 -O2 -Wall -Wextra -o "$OUT/host_test" host_test.cpp ../sandpet_s3/bed.cpp ../sandpet_s3/field.cpp ../sandpet_s3/life.cpp ../sandpet_s3/pet.cpp
"$OUT/host_test"
if [ -n "$1" ]; then
  g++ -std=c++17 -O2 -Wall -Wextra -o "$OUT/sim" sim.cpp ../sandpet_s3/*.cpp
  "$OUT/sim" "$1"
fi
rm -rf "$OUT"
