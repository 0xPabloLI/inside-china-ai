/**
 * Tests for the Kaggle model-cache build script's poll/cleanup gates (#1652).
 *
 * `scripts/short-video/kaggle/push-model-cache-build.sh` is the only script
 * that puts an HF write token inside a remote private kernel, so every
 * terminal path has to delete that kernel. Three gates used to be readable
 * only by eye:
 *  - cleanup runs on success, kernel ERROR, poll timeout and push failure;
 *  - a COMPLETE that arrives before any QUEUED/RUNNING is stale (Kaggle keeps
 *    the previous version's terminal status) and must not be trusted;
 *  - five consecutive status-probe failures fail closed.
 *
 * The script exposes three default-preserving seams (`BUILD_POLL_INTERVAL_S`,
 * `BUILD_POLL_BUDGET_S`, `BUILD_LOG_DIR`) so these tests run instantly instead
 * of waiting 30 s per probe. Everything else is driven through PATH shims for
 * `kaggle` and `sleep`; no Kaggle call and no HF upload happens here.
 *
 * Production defaults are pinned by the last test so the seams cannot quietly
 * change a real build's cadence.
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const REPO_ROOT = join(import.meta.dirname, "..", "..", "..");
const SCRIPT = join(REPO_ROOT, "scripts", "short-video", "kaggle", "push-model-cache-build.sh");

const KAGGLE_SHIM = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const args = process.argv.slice(2);
fs.appendFileSync(process.env.KAGGLE_CALL_LOG, args.join(" ") + "\\n");
const sub = args.slice(0, 2).join(" ");
if (sub === "kernels push") process.exit(Number(process.env.KAGGLE_PUSH_RC || "0"));
if (sub === "kernels delete") process.exit(0);
if (sub === "kernels logs") {
  process.stdout.write(process.env.KAGGLE_LOGS || "");
  process.exit(0);
}
if (sub === "kernels status") {
  const dir = process.env.KAGGLE_STATE_DIR;
  const seq = fs.readFileSync(path.join(dir, "status.seq"), "utf8").split("\\n").filter(Boolean);
  const idxFile = path.join(dir, "status.idx");
  const idx = fs.existsSync(idxFile) ? Number(fs.readFileSync(idxFile, "utf8")) : 0;
  fs.writeFileSync(idxFile, String(idx + 1));
  const line = seq[Math.min(idx, seq.length - 1)] || "0|";
  const sep = line.indexOf("|");
  const code = line.slice(0, sep);
  const text = line.slice(sep + 1);
  if (code === "0") process.stdout.write(text + "\\n");
  else process.stderr.write(text + "\\n");
  process.exit(Number(code));
}
process.exit(0);
`;

const SLEEP_SHIM = `#!/usr/bin/env node
process.exit(0);
`;

const sandboxes = [];

function makeSandbox() {
  const root = mkdtempSync(join(tmpdir(), "kaggle-build-1652-"));
  sandboxes.push(root);
  const bin = join(root, "bin");
  const state = join(root, "state");
  const logs = join(root, "logs");
  const temp = join(root, "tmp");
  for (const dir of [bin, state, logs, temp]) mkdirSync(dir);
  for (const [name, body] of [
    ["kaggle", KAGGLE_SHIM],
    ["sleep", SLEEP_SHIM],
  ]) {
    const file = join(bin, name);
    writeFileSync(file, body);
    chmodSync(file, 0o755);
  }
  return { root, bin, state, logs, temp, callLog: join(root, "calls.log") };
}

afterEach(() => {
  while (sandboxes.length > 0) {
    rmSync(sandboxes.pop(), { recursive: true, force: true });
  }
});

/**
 * @param {ReturnType<typeof makeSandbox>} sandbox
 * @param {{statuses?: string[], pushRc?: number, logs?: string, token?: boolean, budgetS?: number}} [opts]
 */
function runBuild(sandbox, opts = {}) {
  if (opts.statuses) {
    writeFileSync(join(sandbox.state, "status.seq"), opts.statuses.join("\n") + "\n");
  }
  const env = {
    ...process.env,
    PATH: `${sandbox.bin}:${process.env.PATH}`,
    TMPDIR: sandbox.temp,
    HF_TOKEN: opts.token === false ? "" : "hf_1652_test_token",
    HF_TOKEN_FILE: join(sandbox.root, "no-such-token-file"),
    BUILD_LOG_DIR: sandbox.logs,
    BUILD_POLL_INTERVAL_S: "0",
    BUILD_POLL_BUDGET_S: String(opts.budgetS ?? 600),
    KAGGLE_CALL_LOG: sandbox.callLog,
    KAGGLE_STATE_DIR: sandbox.state,
    KAGGLE_LOGS: opts.logs ?? "",
    KAGGLE_PUSH_RC: String(opts.pushRc ?? 0),
  };
  const result = spawnSync("bash", [SCRIPT], {
    cwd: REPO_ROOT,
    env,
    encoding: "utf8",
    timeout: 30_000,
  });
  return {
    ...result,
    calls: existsSync(sandbox.callLog)
      ? readFileSync(sandbox.callLog, "utf8").split("\n").filter(Boolean)
      : [],
  };
}

const deletes = (calls) => calls.filter((line) => line.startsWith("kernels delete"));
const pushes = (calls) => calls.filter((line) => line.startsWith("kernels push"));

function expectWorkDirRemoved(sandbox) {
  expect(readdirSync(sandbox.temp)).toEqual([]);
}

describe("push-model-cache-build.sh (#1652)", () => {
  it("deletes the private kernel and only reports success when the log carries CACHE_URL", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, {
      statuses: [
        "0|KernelWorkerStatus.QUEUED",
        "0|KernelWorkerStatus.RUNNING",
        "0|KernelWorkerStatus.COMPLETE",
      ],
      logs: "CACHE_URL=https://huggingface.co/datasets/x/resolve/main/a.tar\nCACHE_SHA256=deadbeef\narchive: a.tar\n",
    });

    expect(res.status).toBe(0);
    expect(res.stdout).toContain("cache archive published");
    expect(pushes(res.calls)).toHaveLength(1);
    expect(deletes(res.calls)).toHaveLength(1);
    expect(deletes(res.calls)[0]).toContain("--yes");
    const logFiles = readdirSync(sandbox.logs);
    expect(logFiles).toHaveLength(1);
    expect(readFileSync(join(sandbox.logs, logFiles[0]), "utf8")).toContain("CACHE_URL=");
    expectWorkDirRemoved(sandbox);
  });

  it("fails and still deletes the kernel when the kernel reports ERROR", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, {
      statuses: ["0|KernelWorkerStatus.QUEUED", "0|KernelWorkerStatus.ERROR"],
      logs: "Traceback: boom\n",
    });

    expect(res.status).toBe(1);
    expect(res.stdout).not.toContain("cache archive published");
    expect(deletes(res.calls)).toHaveLength(1);
    expectWorkDirRemoved(sandbox);
  });

  it("rejects a stale COMPLETE that arrives before any in-flight status", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, {
      statuses: Array.from({ length: 5 }, () => "0|KernelWorkerStatus.COMPLETE"),
      logs: "CACHE_URL=https://huggingface.co/datasets/x/resolve/main/stale.tar\n",
    });

    expect(res.status).toBe(1);
    expect(res.stdout).toContain("stale COMPLETE before any in-flight status (5/5)");
    expect(res.stdout).not.toContain("cache archive published");
    expect(res.calls.filter((line) => line.startsWith("kernels status"))).toHaveLength(5);
    expect(deletes(res.calls)).toHaveLength(1);
    expectWorkDirRemoved(sandbox);
  });

  it("fails closed after five consecutive status-probe failures", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, {
      statuses: Array.from({ length: 5 }, () => "1|proxy exploded"),
    });

    expect(res.status).toBe(1);
    expect(res.stderr).toContain("FAIL: 5 consecutive kaggle status failures");
    expect(res.calls.filter((line) => line.startsWith("kernels status"))).toHaveLength(5);
    expect(deletes(res.calls)).toHaveLength(1);
    expectWorkDirRemoved(sandbox);
  });

  it("fails and deletes the kernel when the poll budget runs out", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, {
      statuses: ["0|KernelWorkerStatus.QUEUED"],
      budgetS: 0,
    });

    expect(res.status).toBe(1);
    expect(res.stderr).toContain("FAIL: timed out waiting for");
    expect(deletes(res.calls)).toHaveLength(1);
    expectWorkDirRemoved(sandbox);
  });

  it("deletes the kernel when the push itself fails", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, { statuses: [], pushRc: 1 });

    expect(res.status).toBe(1);
    expect(pushes(res.calls)).toHaveLength(1);
    expect(deletes(res.calls)).toHaveLength(1);
    expectWorkDirRemoved(sandbox);
  });

  it("refuses to run without an HF token and never pushes or deletes", () => {
    const sandbox = makeSandbox();
    const res = runBuild(sandbox, { token: false });

    expect(res.status).toBe(1);
    expect(res.stderr).toContain("FAIL: no HF token");
    expect(res.calls).toEqual([]);
    expectWorkDirRemoved(sandbox);
  });

  it("keeps the production defaults for poll interval, budget and log dir", () => {
    const script = readFileSync(SCRIPT, "utf8");
    expect(script).toContain('POLL_INTERVAL_S="${BUILD_POLL_INTERVAL_S:-30}"');
    expect(script).toContain('POLL_BUDGET_S="${BUILD_POLL_BUDGET_S:-7200}"');
    expect(script).toContain('LOG_DIR="${BUILD_LOG_DIR:-$HERE/../output}"');
    expect(script).not.toMatch(/sleep 30\b/);
  });
});
