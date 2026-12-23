#!/usr/bin/env node
/**
 * SearXNG resource lifecycle (#891).
 *
 * The self-hosted SearXNG container is part of the default discovery path, but
 * keeping it resident all day costs ~460 MiB and a little CPU. This module
 * parks it when it has been idle (Docker NetIO unchanged) or when the host is
 * under memory pressure, and brings it back before the pipeline uses it.
 *
 * It deliberately stops only the container. colima itself, cobalt, watchtower
 * and buildkit stay up; the VM is shared with other tools.
 *
 * Usage:
 *   node scripts/searxng/lifecycle.mjs ensure [--quiet]   # start if stopped
 *   node scripts/searxng/lifecycle.mjs park [--apply]     # stop when idle/pressure
 *   node scripts/searxng/lifecycle.mjs status
 *
 * Env:
 *   SEARXNG_URL                 config endpoint (default http://localhost:8888/config)
 *   SEARXNG_IDLE_MINUTES        idle window before parking (default 15)
 *   SEARXNG_PRESSURE_FREE_PCT   park when host free memory is below this (default 15)
 *   SEARXNG_PRESSURE_GRACE_MINUTES  quiet window before a pressure stop (default 2)
 *   SEARXNG_PARK_STATE          state file (default ~/.searxng-park-state.json)
 *   SEARXNG_AUTO_START=0        callers skip ensure (pipeline-side opt-out)
 */
import { execFile } from "node:child_process";
import { promises as fs, realpathSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const CONTAINER_NAME = "searxng";
export const SEARXNG_URL = process.env.SEARXNG_URL || "http://localhost:8888/config";
export const IDLE_MS = Math.max(0, Number(process.env.SEARXNG_IDLE_MINUTES ?? 15)) * 60_000;
export const PRESSURE_FREE_PCT = Number(process.env.SEARXNG_PRESSURE_FREE_PCT ?? 15);
export const PRESSURE_GRACE_MS =
  Math.max(0, Number(process.env.SEARXNG_PRESSURE_GRACE_MINUTES ?? 2)) * 60_000;
export const STATE_PATH =
  process.env.SEARXNG_PARK_STATE || path.join(os.homedir(), ".searxng-park-state.json");

const DOCKER_TIMEOUT_MS = 15_000;
const COLIMA_TIMEOUT_MS = 10_000;
const COLIMA_START_TIMEOUT_MS = 120_000;
const COLIMA_READY_TIMEOUT_MS = 45_000;
const START_TIMEOUT_MS = 30_000;
const MEMORY_PRESSURE_BIN = "/usr/bin/memory_pressure";
// The park agent's NetIO baseline is up to 5 minutes stale, so a query that
// started seconds before the sample can look quiet. Re-sample after this
// settle delay before an actual stop; movement aborts the park.
const PARK_SETTLE_MS = 10_000;

/** Normalize Docker's "43.2MB / 15.1MB" NetIO reading for equality checks. */
export function parseNetIo(raw) {
  const text = String(raw ?? "").trim();
  const match = text.match(/^(\S+)\s*\/\s*(\S+)$/);
  return match ? `${match[1]} / ${match[2]}` : null;
}

/** Read the free percentage from macOS `memory_pressure` output. */
export function parseMemoryFreePct(text) {
  const match = String(text ?? "").match(/System-wide memory free percentage:\s*(\d+)\s*%/);
  return match ? Number(match[1]) : null;
}

/** Shared opt-out for pipeline callers (`SEARXNG_AUTO_START=0`). */
export function isSearxngAutoStartEnabled() {
  return process.env.SEARXNG_AUTO_START !== "0";
}

/**
 * #1693: ensure outcomes that mean "we deliberately did not try", not "the
 * sidecar is down". Both return before the httpOk probe, so an operator who
 * disabled auto-start (or runs off-macOS) may still have a healthy instance at
 * SEARXNG_URL — callers must keep failing open for these. Every other
 * non-ok reason (colima-not-running, docker-start-failed, start-timeout,
 * ensure-threw) is a genuine start failure.
 */
export const BENIGN_ENSURE_REASONS = new Set(["auto-start-disabled", "not-macos"]);

/**
 * Advance the idle clock. The first sample, or a changed NetIO reading, resets
 * it; an unchanged reading keeps the previous timestamp.
 */
export function nextParkState({ now, netIo, previous } = {}) {
  if (!netIo) return previous ?? null;
  if (!previous || previous.netIo !== netIo) return { netIo, lastChangeAt: now };
  return previous;
}

/**
 * Park when the host is under pressure, or when NetIO has not moved for the
 * idle window. Pressure wins so a busy container still yields memory.
 */
export function decidePark({
  now,
  lastChangeAt,
  netIo,
  lastNetIo,
  freePct,
  idleMs = IDLE_MS,
  pressureFreePct = PRESSURE_FREE_PCT,
  pressureGraceMs = PRESSURE_GRACE_MS,
} = {}) {
  // No baseline means the first sample just established it; never stop before
  // there is evidence of how long the container has been quiet.
  const hasBaseline = Number.isFinite(lastChangeAt) && Boolean(netIo) && Boolean(lastNetIo);
  const quietFor = hasBaseline ? now - lastChangeAt : null;
  if (
    Number.isFinite(freePct) &&
    freePct < pressureFreePct &&
    quietFor != null &&
    quietFor >= pressureGraceMs
  ) {
    return { park: true, reason: "pressure" };
  }
  if (quietFor != null && netIo === lastNetIo && quietFor >= idleMs) {
    return { park: true, reason: "idle" };
  }
  return { park: false, reason: null };
}

// Directories the Docker CLI and colima are installed in on this machine
// (Homebrew on Apple Silicon, Homebrew on Intel, then the system defaults).
const TOOL_PATH_DIRS = [
  "/opt/homebrew/bin",
  "/usr/local/bin",
  "/usr/bin",
  "/bin",
  "/usr/sbin",
  "/sbin",
];

/**
 * PATH for the lifecycle's child processes.
 *
 * #1693: merge, don't fall back. `process.env.PATH || fallback` only helped a
 * shell with an EMPTY PATH; a restricted-but-non-empty PATH (Doubao agent
 * shells, cron, launchd) silently made `colima` unresolvable — ENOENT was
 * caught by colimaRunning() and reported as "colima is not running", so the
 * parked container was never started and every run counted a zero result.
 * Preserve the caller's order and append the tool directories it lacks.
 *
 * @param {string} [current] PATH to extend (defaults to process.env.PATH)
 * @returns {string} colon-joined, de-duplicated PATH
 */
export function buildToolPath(current = process.env.PATH) {
  const parts = [...String(current ?? "").split(":"), ...TOOL_PATH_DIRS];
  return [...new Set(parts.filter(Boolean))].join(":");
}

async function run(cmd, args, { timeout = DOCKER_TIMEOUT_MS } = {}) {
  const { stdout, stderr } = await execFileAsync(cmd, args, {
    timeout,
    maxBuffer: 2 * 1024 * 1024,
    env: {
      ...process.env,
      PATH: buildToolPath(),
    },
  });
  return { stdout: stdout.trim(), stderr: stderr.trim() };
}

async function docker(args, opts) {
  // The host Docker CLI is not reliable on this machine; colima ssh is.
  return run("colima", ["ssh", "--", "sudo", "docker", ...args], opts);
}

async function colimaRunning() {
  try {
    await run("colima", ["status"], { timeout: COLIMA_TIMEOUT_MS });
    return true;
  } catch {
    return false;
  }
}

/**
 * Arguments for retrying `colima start` from the user's launchd domain.
 *
 * 2026-12-23: Doubao agent shells run under an XPC service whose sandbox
 * cannot start Apple's Virtualization.framework VM. Lima logs
 * `VZErrorDomain Code=2 ... com.apple.security.virtualization entitlement`
 * even though the limactl binary carries that entitlement. `launchctl
 * asuser` moves the start into the user's GUI/launchd session, where it
 * succeeds. `launchctl` does not inherit our PATH/HOME, so pass them
 * explicitly through /usr/bin/env.
 */
export function buildLaunchctlColimaStartArgs({
  uid = typeof process.getuid === "function" ? process.getuid() : null,
  home = process.env.HOME || os.homedir(),
  path = buildToolPath(),
  env = process.env,
} = {}) {
  const args = ["asuser", String(uid), "/usr/bin/env", `HOME=${home}`, `PATH=${path}`];
  for (const key of ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "COLIMA_HOME"]) {
    if (env?.[key]) args.push(`${key}=${env[key]}`);
  }
  args.push("colima", "start");
  return args;
}

export async function startColima({ timeout = COLIMA_START_TIMEOUT_MS, runFn = run } = {}) {
  try {
    return await runFn("colima", ["start"], { timeout });
  } catch (err) {
    // Direct start from the agent shell fails on Virtualization entitlement;
    // retry in the user's launchd session before declaring the VM dead.
    try {
      return await runFn("/bin/launchctl", buildLaunchctlColimaStartArgs(), { timeout });
    } catch (fallbackErr) {
      const direct = String(err.stderr || err.message || err);
      const fallback = String(fallbackErr.stderr || fallbackErr.message || fallbackErr);
      throw new Error(`colima start failed: ${direct}; launchctl fallback failed: ${fallback}`);
    }
  }
}

/**
 * Start the shared Colima VM on demand, then wait until its Docker daemon
 * answers. This is deliberately opt-in: idle/park lifecycle checks and
 * selector health probes must not wake the VM; only a caller that is about to
 * use a local Docker-backed service (SearXNG in search-sources) asks for it.
 *
 * `SEARXNG_AUTO_START=0` and non-macOS hosts keep the old no-op behavior.
 */
export async function ensureColima({
  quiet = false,
  log = console.log,
  deps = {},
  platform = process.platform,
} = {}) {
  const {
    colimaRunning: colimaRunningFn = colimaRunning,
    startColima: startColimaFn = startColima,
    docker: dockerFn = docker,
    sleep: sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: nowFn = Date.now,
  } = deps;
  if (!isSearxngAutoStartEnabled()) {
    return { ok: false, skipped: true, reason: "auto-start-disabled" };
  }
  if (platform !== "darwin") return { ok: false, skipped: true, reason: "not-macos" };
  if (await colimaRunningFn()) return { ok: true, started: false };
  try {
    await startColimaFn({ timeout: COLIMA_START_TIMEOUT_MS });
  } catch (err) {
    if (!quiet) log(`searxng: colima start failed: ${err.stderr || err.message}`);
    return {
      ok: false,
      reason: "colima-start-failed",
      error: String(err.stderr || err.message),
    };
  }
  const deadline = nowFn() + COLIMA_READY_TIMEOUT_MS;
  while (nowFn() < deadline) {
    try {
      await dockerFn(["info"], { timeout: COLIMA_TIMEOUT_MS });
      if (!quiet) log("searxng: colima started on demand");
      return { ok: true, started: true };
    } catch {
      await sleepFn(1000);
    }
  }
  if (!quiet) log("searxng: colima started but docker daemon is not ready");
  return { ok: false, reason: "colima-not-ready" };
}

async function containerRunning() {
  try {
    const { stdout } = await docker(["inspect", "-f", "{{.State.Running}}", CONTAINER_NAME], {
      timeout: COLIMA_TIMEOUT_MS,
    });
    return stdout === "true";
  } catch {
    return false;
  }
}

async function readNetIo() {
  try {
    const { stdout } = await docker(
      ["stats", "--no-stream", "--format", "{{.NetIO}}", CONTAINER_NAME],
      { timeout: DOCKER_TIMEOUT_MS },
    );
    return parseNetIo(stdout);
  } catch {
    return null;
  }
}

async function readMemoryFreePct() {
  try {
    const { stdout } = await run(MEMORY_PRESSURE_BIN, [], { timeout: DOCKER_TIMEOUT_MS });
    return parseMemoryFreePct(stdout);
  } catch {
    return null;
  }
}

async function httpOk() {
  try {
    const res = await fetch(SEARXNG_URL, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function readState(file = STATE_PATH) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return null;
  }
}

async function writeState(state, file = STATE_PATH) {
  await fs.writeFile(file, `${JSON.stringify(state, null, 2)}\n`);
}

async function removeState(file = STATE_PATH) {
  await fs.rm(file, { force: true });
}

/**
 * Idempotently start the container. It never starts colima unless the caller
 * passes `startColima: true` (search-sources does this right before it needs
 * SearXNG; lifecycle/selector-health callers keep the default false so a
 * status probe cannot wake the shared VM).
 */
export async function ensureSearxng({
  quiet = false,
  log = console.log,
  startColima: shouldStartColima = false,
  ensureColimaFn = ensureColima,
} = {}) {
  if (!isSearxngAutoStartEnabled()) {
    return { ok: false, skipped: true, reason: "auto-start-disabled" };
  }
  if (process.platform !== "darwin") return { ok: false, skipped: true, reason: "not-macos" };
  if (await httpOk()) return { ok: true, started: false };
  if (!(await colimaRunning())) {
    if (!shouldStartColima) {
      if (!quiet) log("searxng: colima is not running; not starting the VM");
      return { ok: false, skipped: true, reason: "colima-not-running" };
    }
    const colima = await ensureColimaFn({ quiet, log }).catch((e) => ({
      ok: false,
      reason: "colima-start-failed",
      error: String(e?.message || e),
    }));
    if (!colima?.ok) {
      return {
        ok: false,
        reason: colima?.reason === "colima-not-ready" ? "colima-not-ready" : "colima-start-failed",
        error: colima?.error,
      };
    }
  }
  try {
    await docker(["start", CONTAINER_NAME], { timeout: START_TIMEOUT_MS });
  } catch (err) {
    if (!quiet) log(`searxng: docker start failed: ${err.stderr || err.message}`);
    return {
      ok: false,
      reason: "docker-start-failed",
      error: String(err.stderr || err.message),
    };
  }
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (await httpOk()) {
      if (!quiet) log("searxng: started");
      return { ok: true, started: true };
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (!quiet) log("searxng: start timed out");
  return { ok: false, reason: "start-timeout" };
}

/** Stop the container when idle or under memory pressure. */
export async function parkSearxng({
  apply = false,
  now = Date.now(),
  idleMs = IDLE_MS,
  pressureFreePct = PRESSURE_FREE_PCT,
  statePath = STATE_PATH,
  settleMs = PARK_SETTLE_MS,
  log = console.log,
  deps = {},
  platform = process.platform,
} = {}) {
  const {
    colimaRunning: colimaRunningFn = colimaRunning,
    containerRunning: containerRunningFn = containerRunning,
    readNetIo: readNetIoFn = readNetIo,
    readMemoryFreePct: readMemoryFreePctFn = readMemoryFreePct,
    docker: dockerFn = docker,
  } = deps;
  if (platform !== "darwin") return { park: false, skipped: true, reason: "not-macos" };
  if (!(await colimaRunningFn())) {
    return { park: false, skipped: true, reason: "colima-not-running" };
  }
  if (!(await containerRunningFn())) {
    await removeState(statePath);
    return { park: false, skipped: true, reason: "container-not-running" };
  }

  const netIo = await readNetIoFn();
  const freePct = await readMemoryFreePctFn();
  const previous = await readState(statePath);
  const state = nextParkState({ now, netIo, previous });
  if (state && state !== previous) await writeState(state, statePath);

  const decision = decidePark({
    now,
    lastChangeAt: state?.lastChangeAt,
    netIo,
    lastNetIo: state?.netIo,
    freePct,
    idleMs,
    pressureFreePct,
  });
  if (!decision.park) {
    return {
      park: false,
      reason: null,
      netIo,
      freePct,
      idleMinutes: state ? Math.round((now - state.lastChangeAt) / 60_000) : 0,
    };
  }
  if (!apply) return { park: false, wouldPark: true, reason: decision.reason, netIo, freePct };

  if (settleMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, settleMs));
    const recheck = await readNetIoFn();
    if (recheck && recheck !== netIo) {
      // Traffic appeared between the sample and the stop: a query is in
      // flight and the stale baseline lied. Leave it running.
      return { park: false, skipped: true, reason: "netio-moved-during-settle", netIo, recheck };
    }
  }

  try {
    await dockerFn(["stop", CONTAINER_NAME], { timeout: 60_000 });
    await removeState(statePath);
    const message = `searxng: parked (${decision.reason})`;
    log(message);
    return { park: true, reason: decision.reason, netIo, freePct };
  } catch (err) {
    return {
      park: false,
      reason: "stop-failed",
      error: String(err.stderr || err.message),
    };
  }
}

export async function statusSearxng({ statePath = STATE_PATH, now = Date.now() } = {}) {
  const [colima, running, netIo, freePct] = await Promise.all([
    colimaRunning(),
    containerRunning(),
    readNetIo(),
    readMemoryFreePct(),
  ]);
  const http = await httpOk();
  const state = await readState(statePath);
  const decision = decidePark({
    now,
    lastChangeAt: state?.lastChangeAt,
    netIo,
    lastNetIo: state?.netIo,
    freePct,
  });
  return { colima, running, http, netIo, freePct, state, decision };
}

async function main() {
  const command = process.argv[2] || "status";
  const apply = process.argv.includes("--apply");
  const quiet = process.argv.includes("--quiet");

  if (command === "ensure") {
    const result = await ensureSearxng({ quiet });
    console.log(JSON.stringify(result));
    return;
  }
  if (command === "park") {
    const result = await parkSearxng({ apply });
    console.log(JSON.stringify(result));
    return;
  }
  if (command === "status") {
    console.log(JSON.stringify(await statusSearxng(), null, 2));
    return;
  }
  console.error("usage: lifecycle.mjs ensure [--quiet] | park [--apply] | status");
  process.exitCode = 2;
}

const invokedPath = process.argv[1] ? realpathSync(process.argv[1]) : "";
if (invokedPath && invokedPath === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
