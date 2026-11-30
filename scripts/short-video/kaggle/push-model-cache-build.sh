#!/usr/bin/env bash
# push-model-cache-build.sh — build + publish the #1537 Colab model cache.
#
# The build runs on Kaggle on purpose: `xpabloli/cosyvoice3-model` already holds
# the Fun-CosyVoice3 weights, so the archive is tarred from the mounted dataset
# (no 5.4GB download on the laptop, no Colab quota) and uploaded straight to the
# public HuggingFace dataset that `COSYVOICE3_COLAB_MODEL_CACHE_URL` points at.
#
# The HF token travels only inside a *private* Kaggle kernel. That kernel is the
# token's container, so it is deleted on every terminal path — success, kernel
# error, poll timeout, Ctrl-C — by the EXIT trap. Prefer a fine-grained token
# limited to the cache dataset when rotating credentials.
#
# Usage:
#   scripts/short-video/kaggle/push-model-cache-build.sh
#
# Requires: `kaggle` CLI authenticated as xpabloli, HF write token in $HF_TOKEN
# or ~/.cache/huggingface/token.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE="$HERE/build-model-cache-kernel.py"
# A fresh slug per build: Kaggle keeps a kernel's last terminal status, so a
# fixed slug can make the first probe after push report the previous version's
# COMPLETE (the race documented for digital-human on 2026-09-09).
KERNEL_ID="xpabloli/1537-colab-model-cache-$(date -u +%Y%m%dt%H%M%S)"
HF_REPO="${HF_REPO:-0xpabloli/cosyvoice3-colab-cache}"
TARGET_NAME="${TARGET_NAME:-cosyvoice3-model-cache.tar}"

# Test seams (#1652). Defaults reproduce production exactly: 30 s poll, 2 h
# budget, logs beside the other short-video artifacts. The tests shrink the
# first two to 0 and point the third at a temp dir so the polling/cleanup gates
# can be exercised without waiting.
POLL_INTERVAL_S="${BUILD_POLL_INTERVAL_S:-30}"
POLL_BUDGET_S="${BUILD_POLL_BUDGET_S:-7200}"
LOG_DIR="${BUILD_LOG_DIR:-$HERE/../output}"

if [ "$#" -ne 0 ]; then
  echo "FAIL: this script takes no flags (a build always waits and always deletes its kernel)" >&2
  exit 2
fi

[ -f "$TEMPLATE" ] || { echo "FAIL: missing $TEMPLATE" >&2; exit 1; }

TOKEN_FILE="${HF_TOKEN_FILE:-$HOME/.cache/huggingface/token}"
TOKEN="${HF_TOKEN:-$(cat "$TOKEN_FILE" 2>/dev/null || true)}"
[ -n "$TOKEN" ] || { echo "FAIL: no HF token (set HF_TOKEN or $TOKEN_FILE)" >&2; exit 1; }

# `kaggle` calls can hang on a flaky proxy; a bounded wrapper makes the 2h poll
# budget actually enforceable and keeps the EXIT trap from waiting forever.
kaggle_call() {
  local limit="$1"
  shift
  python3 - "$limit" "$@" <<'PY'
import os
import subprocess
import sys

limit = float(sys.argv[1])
# #1652: the wrapper used to exec `sys.argv[2:]`, which starts at the
# subcommand ("kernels push"), so every call died with FileNotFoundError and
# the cleanup delete never ran either. KAGGLE_BIN is a test seam; production
# keeps the CLI resolved from PATH.
binary = os.environ.get("KAGGLE_BIN") or "kaggle"
try:
    proc = subprocess.run([binary, *sys.argv[2:]], capture_output=True, text=True, timeout=limit)
except subprocess.TimeoutExpired as exc:
    out = (exc.stdout or "") + (exc.stderr or "")
    sys.stderr.write(f"kaggle call timed out after {limit:.0f}s\n{out}")
    sys.exit(124)
except OSError as exc:
    sys.stderr.write(f"kaggle call could not start {binary}: {exc}\n")
    sys.exit(127)
sys.stdout.write(proc.stdout)
sys.stderr.write(proc.stderr)
sys.exit(proc.returncode)
PY
}

WORK="$(mktemp -d)"
PUSH_ATTEMPTED=0

cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  rm -rf "$WORK"
  if [ "$PUSH_ATTEMPTED" -eq 1 ]; then
    echo "==> deleting private builder kernel (token hygiene)"
    if ! kaggle_call 120 kernels delete "$KERNEL_ID" --yes >/dev/null 2>&1; then
      echo "WARN: kernel delete failed — delete $KERNEL_ID manually" >&2
    fi
  fi
  exit "$rc"
}
trap cleanup EXIT INT TERM

TEMPLATE_FOR_PY="$TEMPLATE" WORK_FOR_PY="$WORK" TOKEN_FOR_PY="$TOKEN" \
HF_REPO_FOR_PY="$HF_REPO" TARGET_FOR_PY="$TARGET_NAME" KERNEL_ID_FOR_PY="$KERNEL_ID" \
python3 - <<'PY'
import base64, json, os, pathlib

template = pathlib.Path(os.environ["TEMPLATE_FOR_PY"]).read_text()
work = pathlib.Path(os.environ["WORK_FOR_PY"])
token_b64 = base64.b64encode(os.environ["TOKEN_FOR_PY"].encode()).decode()

rendered = (
    template.replace("__HF_TOKEN_B64__", token_b64)
    .replace("__HF_REPO__", os.environ["HF_REPO_FOR_PY"])
    .replace("__TARGET_NAME__", os.environ["TARGET_FOR_PY"])
)
work.joinpath("build_model_cache.py").write_text(rendered)
work.joinpath("kernel-metadata.json").write_text(
    json.dumps(
        {
            "id": os.environ["KERNEL_ID_FOR_PY"],
            "title": "1537-colab-model-cache",
            "code_file": "build_model_cache.py",
            "language": "python",
            "kernel_type": "script",
            "is_private": True,
            "enable_gpu": False,
            "enable_tpu": False,
            "enable_internet": True,
            "machine_shape": "",
            "dataset_sources": ["xpabloli/cosyvoice3-model"],
            "competition_sources": [],
            "kernel_sources": [],
            "model_sources": [],
        },
        indent=2,
    )
    + "\n"
)
print("rendered kernel:", work)
PY

echo "==> pushing $KERNEL_ID"
PUSH_ATTEMPTED=1
kaggle_call 180 kernels push -p "$WORK"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
LOG_FILE="$LOG_DIR/model-cache-build-$STAMP.log"
mkdir -p "$LOG_DIR"

echo "==> waiting for $KERNEL_ID (poll 30s, budget 2h)"
DEADLINE=$(( $(date +%s) + POLL_BUDGET_S ))
INFLIGHT=0
STALE_COMPLETE=0
PROBE_FAILS=0
while :; do
  if STATUS_TEXT="$(kaggle_call 60 kernels status "$KERNEL_ID" 2>&1)"; then
    PROBE_FAILS=0
  else
    PROBE_FAILS=$((PROBE_FAILS + 1))
    echo "transient probe failure $PROBE_FAILS/5: $(printf '%s\n' "$STATUS_TEXT" | tail -1)"
    if [ "$PROBE_FAILS" -ge 5 ]; then
      echo "FAIL: 5 consecutive kaggle status failures" >&2
      exit 1
    fi
    sleep "$POLL_INTERVAL_S"
    continue
  fi
  printf '%s\n' "$STATUS_TEXT" | tail -1

  case "$STATUS_TEXT" in
    *KernelWorkerStatus.QUEUED* | *KernelWorkerStatus.RUNNING*) INFLIGHT=1 ;;
  esac

  if grep -q "KernelWorkerStatus.COMPLETE" <<<"$STATUS_TEXT"; then
    if [ "$INFLIGHT" -eq 0 ]; then
      STALE_COMPLETE=$((STALE_COMPLETE + 1))
      echo "stale COMPLETE before any in-flight status ($STALE_COMPLETE/5)"
      if [ "$STALE_COMPLETE" -ge 5 ]; then
        echo "FAIL: only stale COMPLETE observed for $KERNEL_ID" >&2
        exit 1
      fi
      sleep "$POLL_INTERVAL_S"
      continue
    fi
    kaggle_call 180 kernels logs "$KERNEL_ID" > "$LOG_FILE" 2>&1 || true
    echo "==> log: $LOG_FILE"
    grep -E "CACHE_URL=|CACHE_SHA256=|archive:" "$LOG_FILE" | tail -5 || true
    if grep -q "CACHE_URL=" "$LOG_FILE"; then
      echo "✅ cache archive published: $(grep -o 'CACHE_URL=.*' "$LOG_FILE" | tail -1 | cut -d= -f2-)"
      echo "   set COSYVOICE3_COLAB_MODEL_CACHE_SHA256 to the CACHE_SHA256 line above"
      exit 0
    fi
    echo "FAIL: kernel completed without CACHE_URL; see $LOG_FILE" >&2
    exit 1
  fi
  if grep -qE "KernelWorkerStatus.ERROR|KernelWorkerStatus.CANCEL" <<<"$STATUS_TEXT"; then
    kaggle_call 180 kernels logs "$KERNEL_ID" > "$LOG_FILE" 2>&1 || true
    echo "FAIL: kernel did not complete; log: $LOG_FILE" >&2
    tail -40 "$LOG_FILE" >&2 || true
    exit 1
  fi
  if [ "$(date +%s)" -ge "$DEADLINE" ]; then
    echo "FAIL: timed out waiting for $KERNEL_ID" >&2
    exit 1
  fi
  sleep "$POLL_INTERVAL_S"
done
