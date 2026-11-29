/**
 * Sourcing timing — Phase 1 of #1627 (observe, do not change behaviour).
 *
 * The fresh-pack profile shows `step-1.5-sourcing` at 86.6 % of the run
 * (`minimax-h3-image`: 2261.8 s of 2612.1 s), but the only recorded number is
 * the whole step. This module accumulates wall time per stage plus per-search
 * and per-download counters, then writes one `sourcing-timing.json` next to the
 * other run artifacts (`output/<slug>/`).
 *
 * Invariants:
 *   - timing never changes the sourcing result: every hook is additive, and a
 *     failed write only warns (`Failure & Rollback` in the spec);
 *   - stages are sequential buckets, so `sum(stages) ≤ total` and the gap
 *     (`unattributedMs`) is the acceptance signal (≤ 5 %);
 *   - `downloads` is a cross-cutting breakdown of time already counted inside
 *     the enclosing stage — it is NOT additive with `stages`;
 *   - `SHORT_VIDEO_SOURCING_METRICS=0` disables collection and the file.
 *
 * Schema and acceptance: `docs/specs/spec-sourcing-speed-1627.md` (T1).
 */
import { mkdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const SOURCING_TIMING_SCHEMA_VERSION = 1;
export const SOURCING_TIMING_FILE = "sourcing-timing.json";
export const SOURCING_TIMING_STAGE_SUM_TOLERANCE = 0.05;
const MAX_RECORDED_JOBS = 5000;

const round = (value) => Math.round(value);

/**
 * @param {{enabled?: boolean, now?: () => number, clock?: () => string}} [opts]
 */
export function createSourcingTiming({
  enabled = true,
  now = () => performance.now(),
  clock = () => new Date().toISOString(),
} = {}) {
  const startedAt = now();
  /** @type {Map<string, {ms:number, jobs:number, candidates:number, cacheHits:number, sources:Map<string, object>}>} */
  const stages = new Map();
  /** @type {Map<string, number>} */
  const active = new Map();
  /** @type {Array<object>} */
  const jobs = [];
  const downloads = { ms: 0, count: 0, failed: 0, skipped: 0, byStage: new Map() };
  let finished = null;

  const stageEntry = (name) => {
    let entry = stages.get(name);
    if (!entry) {
      entry = { ms: 0, jobs: 0, candidates: 0, cacheHits: 0, sources: new Map() };
      stages.set(name, entry);
    }
    return entry;
  };

  const timer = {
    enabled,
    now,

    start(name) {
      if (!enabled || !name) return;
      // A nested start would silently drop the outer interval; keep the first
      // one and let the matching stop close it.
      if (active.has(name)) return;
      active.set(name, now());
    },

    stop(name) {
      if (!enabled || !name) return;
      const began = active.get(name);
      if (began === undefined) return;
      active.delete(name);
      stageEntry(name).ms += Math.max(0, now() - began);
    },

    /**
     * Wrap a synchronous or async block. Returns the block's value.
     *
     * @template T
     * @param {string} name
     * @param {() => T | Promise<T>} fn
     * @returns {Promise<T> | T}
     */
    measure(name, fn) {
      if (!enabled) return fn();
      timer.start(name);
      try {
        const result = fn();
        if (result && typeof result.then === "function") {
          return result.finally(() => timer.stop(name));
        }
        timer.stop(name);
        return result;
      } catch (err) {
        timer.stop(name);
        throw err;
      }
    },

    /**
     * One search job (source × keyword). `ms` is the awaited duration; under a
     * parallel stage the sum of job ms can exceed the stage wall time, which is
     * exactly why stage `ms` is measured by start/stop, not by summing jobs.
     */
    recordJob({
      stage,
      source,
      keyword = null,
      ms = 0,
      cacheHit = false,
      candidates = 0,
      error = null,
    }) {
      if (!enabled || !stage) return;
      const entry = stageEntry(stage);
      entry.jobs += 1;
      entry.candidates += candidates;
      if (cacheHit) entry.cacheHits += 1;
      const sourceKey = source || "unknown";
      let sourceEntry = entry.sources.get(sourceKey);
      if (!sourceEntry) {
        sourceEntry = { source: sourceKey, jobs: 0, ms: 0, candidates: 0, cacheHits: 0 };
        entry.sources.set(sourceKey, sourceEntry);
      }
      sourceEntry.jobs += 1;
      sourceEntry.ms += Math.max(0, ms);
      sourceEntry.candidates += candidates;
      if (cacheHit) sourceEntry.cacheHits += 1;
      if (jobs.length < MAX_RECORDED_JOBS) {
        const job = {
          stage,
          source: sourceKey,
          keyword,
          cacheHit: cacheHit === true,
          ms: round(Math.max(0, ms)),
          candidates,
        };
        if (error) job.error = String(error);
        jobs.push(job);
      }
    },

    /**
     * One download attempt inside `stage`. `downloads` is a breakdown of time
     * already included in the stage wall bucket — do not add it to `stages`.
     */
    recordDownload({ stage, ms = 0, ok = true, skipped = false }) {
      if (!enabled) return;
      const elapsed = Math.max(0, ms);
      downloads.ms += elapsed;
      downloads.count += 1;
      if (!ok && !skipped) downloads.failed += 1;
      if (skipped) downloads.skipped += 1;
      const key = stage || "unknown";
      let bucket = downloads.byStage.get(key);
      if (!bucket) {
        bucket = { ms: 0, count: 0, failed: 0, skipped: 0 };
        downloads.byStage.set(key, bucket);
      }
      bucket.ms += elapsed;
      bucket.count += 1;
      if (!ok && !skipped) bucket.failed += 1;
      if (skipped) bucket.skipped += 1;
    },

    /** @param {{contentSlug?: string, runAt?: string, reused?: boolean, partial?: boolean}} [extra] */
    finish(extra = {}) {
      if (!enabled) return null;
      if (finished) return finished;
      // Close anything the caller left open so the sum stays comparable.
      for (const name of [...active.keys()]) timer.stop(name);

      const totalMs = Math.max(0, now() - startedAt);
      const stageSumMs = [...stages.values()].reduce((sum, entry) => sum + entry.ms, 0);
      const stagePayload = {};
      for (const [name, entry] of stages) {
        stagePayload[name] = {
          ms: round(entry.ms),
          jobs: entry.jobs,
          candidates: entry.candidates,
          cacheHits: entry.cacheHits,
          sources: [...entry.sources.values()].map((sourceEntry) => ({
            source: sourceEntry.source,
            jobs: sourceEntry.jobs,
            ms: round(sourceEntry.ms),
            candidates: sourceEntry.candidates,
            cacheHits: sourceEntry.cacheHits,
          })),
        };
      }
      const downloadPayload = {
        ms: round(downloads.ms),
        count: downloads.count,
        failed: downloads.failed,
        skipped: downloads.skipped,
        byStage: Object.fromEntries(
          [...downloads.byStage.entries()].map(([name, bucket]) => [
            name,
            {
              ms: round(bucket.ms),
              count: bucket.count,
              failed: bucket.failed,
              skipped: bucket.skipped,
            },
          ]),
        ),
      };
      finished = {
        schemaVersion: SOURCING_TIMING_SCHEMA_VERSION,
        runAt: extra.runAt || clock(),
        contentSlug: extra.contentSlug || null,
        totalMs: round(totalMs),
        stageSumMs: round(stageSumMs),
        unattributedMs: round(Math.max(0, totalMs - stageSumMs)),
        coverage: totalMs > 0 ? Number((stageSumMs / totalMs).toFixed(4)) : 1,
        stages: stagePayload,
        downloads: downloadPayload,
        jobs,
        jobsTruncated: jobs.length >= MAX_RECORDED_JOBS,
        reused: extra.reused === true,
        partial: extra.partial === true,
      };
      return finished;
    },
  };

  return timer;
}

/**
 * Atomic write (tmp + rename) so a crashed run can never leave a half JSON
 * behind. Never throws: the caller keeps sourcing even when the metrics file
 * cannot be written.
 *
 * @param {string} outputDir
 * @param {object|null} timingData
 * @param {{log?: Function, warn?: Function}} [logger]
 */
export function writeSourcingTiming(outputDir, timingData, logger = console) {
  if (!timingData) return { ok: false, skipped: true };
  const target = join(outputDir, SOURCING_TIMING_FILE);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  try {
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(tmp, JSON.stringify(timingData, null, 2) + "\n", "utf8");
    renameSync(tmp, target);
    logger.log?.(
      `⏱️  Sourcing timing: ${target} (${(timingData.coverage * 100).toFixed(2)}% attributed)`,
    );
    return { ok: true, path: target };
  } catch (err) {
    try {
      unlinkSync(tmp);
    } catch {
      // best effort: the temp file may not exist
    }
    logger.warn?.(`⚠️  Sourcing timing not saved: ${err.message}`);
    return { ok: false, error: err.message };
  }
}
