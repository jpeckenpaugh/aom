#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
ARTIFACTS_DIR=${TEST_ARTIFACTS_DIR:-"$ROOT/demos/latest"}
mkdir -p "$ARTIFACTS_DIR/gallery"

docker build -t aom-browser-test:local "$ROOT/test-runner"
docker run --rm --init --name aom-browser-test \
  -e ARTIFACTS_DIR="/artifacts" \
  -v "$ARTIFACTS_DIR:/artifacts" \
  aom-browser-test:local
