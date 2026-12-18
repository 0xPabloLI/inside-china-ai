#!/usr/bin/env bash
# Sync digital human test fixtures into each Kaggle test's input/ staging dir.
# Run before `kaggle datasets push`.
set -euo pipefail

FIXTURES="${DH_FIXTURES_DIR:-}"
if [ -z "$FIXTURES" ] || [ ! -d "$FIXTURES" ]; then
  echo "DH_FIXTURES_DIR must point to the out-of-repo private digital-human fixtures directory." >&2
  echo "Private photos/audio must never be stored in this repository." >&2
  exit 2
fi

sync_echomimicv3() {
  local dir="$(dirname "$0")/echomimicv3-test/input"
  echo "[sync] echomimicv3-test/input"
  cp "$FIXTURES/portrait-fullbody.jpg" "$dir/portrait.jpg"
  cp "$FIXTURES/portrait-face.jpg"     "$dir/weixin-portrait.jpg"
  cp "$FIXTURES/audio.mp3"             "$dir/audio.mp3"
  cp "$FIXTURES/audio-10s.mp3"         "$dir/audio-10s.mp3"
}

sync_infinitetalk() {
  local dir="$(dirname "$0")/infinitetalk-test/input"
  echo "[sync] infinitetalk-test/input"
  cp "$FIXTURES/portrait-face.jpg" "$dir/portrait.jpg"
  cp "$FIXTURES/audio.wav"         "$dir/audio.wav"
}

sync_wan22_s2v() {
  local dir="$(dirname "$0")/wan22-s2v-test/input"
  echo "[sync] wan22-s2v-test/input"
  cp "$FIXTURES/portrait-face.jpg" "$dir/portrait.jpg"
  cp "$FIXTURES/audio.wav"         "$dir/audio.wav"
}

sync_echomimicv3
sync_infinitetalk
sync_wan22_s2v
echo "[sync] done. Now run: kaggle datasets push -p scripts/kaggle/<test>/input/"