/**
 * Bounded concurrency primitives for sourcing (#1627 T2).
 *
 * Phase 1 measured where a fresh pack spends its sourcing wall clock:
 * `ytdlp` search and downloads are independent jobs, while CDP shares one
 * browser session and must stay serial (spec: `docs/specs/spec-sourcing-speed-1627.md`).
 * This module supplies the scheduling pieces only — it never decides what to
 * search, score, or keep.
 *
 * Invariants:
 *   - `concurrency = 1` reproduces the previous serial order: one task runs at
 *     a time, and results merge in submission order;
 *   - a failed task releases its slot and never cancels its siblings;
 *   - the same URL or destination path is never written by two tasks at once.
 */

const asLimit = (value) => {
  const numeric = Math.floor(Number(value));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
};

/**
 * A FIFO semaphore. `run()` resolves with the task's value after the task
 * settles; the slot is released on success and on failure alike.
 *
 * @param {number} [limit]
 */
export function createSemaphore(limit = 1) {
  const max = asLimit(limit);
  /** @type {Array<() => void>} */
  const waiters = [];
  let active = 0;
  let peak = 0;

  const pump = () => {
    if (active >= max || waiters.length === 0) return;
    const resume = waiters.shift();
    active += 1;
    peak = Math.max(peak, active);
    resume();
  };

  return {
    get limit() {
      return max;
    },
    get active() {
      return active;
    },
    get peak() {
      return peak;
    },
    /**
     * @template T
     * @param {() => T | Promise<T>} task
     * @returns {Promise<T>}
     */
    async run(task) {
      await new Promise((resolve) => {
        waiters.push(resolve);
        pump();
      });
      try {
        return await task();
      } finally {
        active = Math.max(0, active - 1);
        pump();
      }
    },
  };
}

/**
 * Serialize tasks that share a key while letting different keys run at once.
 * Tasks with the same key start in submission order.
 */
export function createKeyedQueue() {
  /** @type {Map<string, Promise<void>>} */
  const tails = new Map();

  return {
    /**
     * @template T
     * @param {string} key
     * @param {() => T | Promise<T>} task
     * @returns {Promise<T>}
     */
    run(key, task) {
      const normalized = String(key ?? "");
      const previous = tails.get(normalized) ?? Promise.resolve();
      const current = previous.then(() => task());
      const tail = current.then(
        () => undefined,
        () => undefined,
      );
      tails.set(normalized, tail);
      tail.then(() => {
        // Only the last queued task clears the key; an earlier tail must not
        // drop a successor's chain.
        if (tails.get(normalized) === tail) tails.delete(normalized);
      });
      return current;
    },
  };
}

/** A single-key keyed queue. */
export function createSerialQueue() {
  const queue = createKeyedQueue();
  return {
    /**
     * @template T
     * @param {() => T | Promise<T>} task
     * @returns {Promise<T>}
     */
    run(task) {
      return queue.run("", task);
    },
  };
}

/**
 * Download scheduler for sourcing phases.
 *
 * `schedule()` enqueues one download; `drain()` waits for the batch and merges
 * each task's entries into its target arrays in submission order, so a
 * concurrent phase produces the same array order a serial loop would.
 *
 * Two locks make the download units independent without changing semantics:
 *   - URL lock: a duplicate URL that is still in flight waits for the first
 *     attempt, then re-checks `downloadedUrls`. If the first attempt failed,
 *     the second still runs — exactly what the serial dedup gate would do.
 *   - path lock: two candidates that resolve to the same filename serialize,
 *     so the second one's `existsSync` check sees the first one's file
 *     ("already exists") instead of both writing the same path.
 *
 * @param {Object} opts
 * @param {number} [opts.concurrency]
 * @param {(candidate: object, opts: object) => Promise<void>} opts.execute
 * @param {Set<string>} [opts.downloadedUrls]
 * @param {(url: string) => string} [opts.formatUrl]
 */
export function createDownloadQueue({
  concurrency = 1,
  execute,
  downloadedUrls = new Set(),
  formatUrl = (url) => String(url ?? "").slice(0, 300),
} = {}) {
  if (typeof execute !== "function") {
    throw new TypeError("createDownloadQueue requires an execute function");
  }
  const semaphore = createSemaphore(concurrency);
  const urlQueue = createKeyedQueue();
  const pathQueue = createKeyedQueue();
  /** @type {Array<{targets: {allAssets: Array, failed: Array, skipped: Array}, all: Array, failed: Array, skipped: Array, promise: Promise<void>}>} */
  const tasks = [];
  let scheduled = 0;
  let unexpectedFailures = 0;

  /**
   * @param {Object} entry
   * @param {object} entry.candidate
   * @param {object} entry.opts - same shape `downloadAndRecord` expects, plus
   *   `destPath`; `allAssets` / `failed` / `skipped` are the merge targets.
   * @param {(candidate: object, opts: object) => Promise<void>} [entry.execute] -
   *   per-task executor; defaults to the queue-level one (a phase that mixes
   *   download transports can keep every task in submission order).
   */
  function schedule({ candidate, opts, execute: taskExecute }) {
    const runner = typeof taskExecute === "function" ? taskExecute : execute;
    const targets = {
      allAssets: opts.allAssets,
      failed: opts.failed,
      skipped: opts.skipped,
    };
    const task = { targets, all: [], failed: [], skipped: [], promise: null };
    scheduled += 1;

    const run = async () => {
      const urlKey = candidate?.url ? `url:${candidate.url}` : `path:${opts.destPath}`;
      await urlQueue.run(urlKey, async () => {
        if (candidate?.url && downloadedUrls.has(candidate.url)) {
          task.skipped.push({ source: opts.sourceName, reason: "URL already downloaded" });
          return;
        }
        await pathQueue.run(opts.destPath, () =>
          semaphore.run(() =>
            runner(candidate, {
              ...opts,
              allAssets: task.all,
              failed: task.failed,
              skipped: task.skipped,
            }),
          ),
        );
      });
    };

    task.promise = run().catch((error) => {
      unexpectedFailures += 1;
      task.failed.push({
        source: opts.sourceName,
        keyword: opts.keyword,
        url: candidate?.url ? formatUrl(candidate.url) : undefined,
        error: error?.message || "download-error",
      });
    });
    tasks.push(task);
  }

  /**
   * Wait for every scheduled download and merge the buffered entries into the
   * arrays each task was scheduled against, in submission order.
   */
  async function drain() {
    const batch = tasks.splice(0, tasks.length);
    await Promise.all(batch.map((task) => task.promise));
    for (const task of batch) {
      task.targets.allAssets.push(...task.all);
      task.targets.failed.push(...task.failed);
      task.targets.skipped.push(...task.skipped);
    }
    return { drained: batch.length, unexpectedFailures };
  }

  return {
    schedule,
    drain,
    get active() {
      return semaphore.active;
    },
    get peak() {
      return semaphore.peak;
    },
    get scheduled() {
      return scheduled;
    },
  };
}
