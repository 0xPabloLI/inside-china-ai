import { describe, expect, it } from "vitest";
import {
  createDownloadQueue,
  createKeyedQueue,
  createSemaphore,
  createSerialQueue,
} from "../lib/concurrency.mjs";
import { resolveSourcingConcurrency } from "../lib/asset-sourcer.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe("resolveSourcingConcurrency", () => {
  it("defaults to 2 and treats 1 as the serial fallback", () => {
    expect(resolveSourcingConcurrency(undefined)).toBe(2);
    expect(resolveSourcingConcurrency("")).toBe(2);
    expect(resolveSourcingConcurrency("1")).toBe(1);
    expect(resolveSourcingConcurrency(3)).toBe(3);
    expect(resolveSourcingConcurrency("0")).toBe(2);
    expect(resolveSourcingConcurrency("nope")).toBe(2);
  });
});

describe("createSemaphore", () => {
  it("never exceeds the limit and tracks the peak", async () => {
    const semaphore = createSemaphore(2);
    let active = 0;
    let peak = 0;
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        semaphore.run(async () => {
          active += 1;
          peak = Math.max(peak, active);
          await sleep(15);
          active -= 1;
          return index;
        }),
      ),
    );

    expect(results).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(2);
    expect(semaphore.peak).toBe(2);
    expect(semaphore.active).toBe(0);
  });

  it("releases the slot when a task rejects and keeps siblings running", async () => {
    const semaphore = createSemaphore(1);
    await expect(semaphore.run(async () => Promise.reject(new Error("boom")))).rejects.toThrow(
      "boom",
    );
    await expect(semaphore.run(async () => "next")).resolves.toBe("next");
    expect(semaphore.active).toBe(0);
  });

  it("treats a non-positive limit as serial", async () => {
    const semaphore = createSemaphore(0);
    expect(semaphore.limit).toBe(1);
  });
});

describe("createKeyedQueue", () => {
  it("serializes the same key and allows different keys to overlap", async () => {
    const queue = createKeyedQueue();
    const events = [];
    const first = queue.run("a", async () => {
      events.push("a1-start");
      await sleep(20);
      events.push("a1-end");
    });
    const second = queue.run("a", async () => {
      events.push("a2-start");
      await sleep(5);
      events.push("a2-end");
    });
    const other = queue.run("b", async () => {
      events.push("b-start");
      await sleep(5);
      events.push("b-end");
    });

    await Promise.all([first, second, other]);
    expect(events.indexOf("a2-start")).toBeGreaterThan(events.indexOf("a1-end"));
    expect(events.indexOf("b-start")).toBeLessThan(events.indexOf("a1-end"));
  });

  it("continues the chain after a failed task", async () => {
    const queue = createKeyedQueue();
    await expect(queue.run("k", async () => Promise.reject(new Error("bad")))).rejects.toThrow(
      "bad",
    );
    await expect(queue.run("k", async () => "ok")).resolves.toBe("ok");
  });
});

describe("createSerialQueue", () => {
  it("runs tasks one at a time in submission order", async () => {
    const queue = createSerialQueue();
    const order = [];
    await Promise.all(
      [1, 2, 3].map((value) =>
        queue.run(async () => {
          order.push(`start-${value}`);
          await sleep(5);
          order.push(`end-${value}`);
        }),
      ),
    );
    expect(order).toEqual(["start-1", "end-1", "start-2", "end-2", "start-3", "end-3"]);
  });
});

describe("createDownloadQueue", () => {
  const makeOpts = (targets, extra = {}) => ({
    destPath: "/tmp/x.jpg",
    sourceName: "src",
    keyword: "kw",
    ...targets,
    ...extra,
  });

  it("overlaps downloads up to the limit and merges in submission order", async () => {
    const allAssets = [];
    const failed = [];
    const skipped = [];
    const queue = createDownloadQueue({
      concurrency: 2,
      execute: async (candidate, opts) => {
        await sleep(30);
        opts.allAssets.push({ url: candidate.url });
      },
    });

    const began = Date.now();
    for (const index of [1, 2]) {
      queue.schedule({
        candidate: { url: `https://example.com/${index}.jpg` },
        opts: makeOpts(
          { allAssets, failed, skipped },
          { destPath: `/tmp/${index}.jpg`, sourceName: `src-${index}` },
        ),
      });
    }
    await queue.drain();

    expect(Date.now() - began).toBeLessThan(55);
    expect(queue.peak).toBe(2);
    expect(allAssets.map((entry) => entry.url)).toEqual([
      "https://example.com/1.jpg",
      "https://example.com/2.jpg",
    ]);
  });

  it("runs the same URL once while in flight and records the duplicate as skipped", async () => {
    const allAssets = [];
    const failed = [];
    const skipped = [];
    const seen = [];
    const downloadedUrls = new Set();
    const queue = createDownloadQueue({
      concurrency: 2,
      downloadedUrls,
      execute: async (candidate, opts) => {
        seen.push(candidate.url);
        await sleep(20);
        downloadedUrls.add(candidate.url);
        opts.allAssets.push({ url: candidate.url });
      },
      formatUrl: (url) => url,
    });

    for (const path of ["/tmp/a.jpg", "/tmp/b.jpg"]) {
      queue.schedule({
        candidate: { url: "https://example.com/same.jpg" },
        opts: makeOpts({ allAssets, failed, skipped }, { destPath: path }),
      });
    }
    await queue.drain();

    expect(seen).toEqual(["https://example.com/same.jpg"]);
    expect(allAssets).toHaveLength(1);
    expect(skipped).toEqual([{ source: "src", reason: "URL already downloaded" }]);
  });

  it("serializes the same destination path so the second task sees the file", async () => {
    const allAssets = [];
    const failed = [];
    const skipped = [];
    const written = new Set();
    const order = [];
    const queue = createDownloadQueue({
      concurrency: 2,
      execute: async (candidate, opts) => {
        order.push(`start:${candidate.url}`);
        await sleep(10);
        if (written.has(opts.destPath)) {
          opts.allAssets.push({ url: candidate.url, status: "already exists" });
          return;
        }
        written.add(opts.destPath);
        opts.allAssets.push({ url: candidate.url, status: "downloaded" });
        order.push(`end:${candidate.url}`);
      },
    });

    for (const url of ["https://example.com/1.jpg", "https://example.com/2.jpg"]) {
      queue.schedule({
        candidate: { url },
        opts: makeOpts({ allAssets, failed, skipped }, { destPath: "/tmp/shared.jpg" }),
      });
    }
    await queue.drain();

    expect(allAssets.map((entry) => entry.status)).toEqual(["downloaded", "already exists"]);
    expect(order).toEqual([
      "start:https://example.com/1.jpg",
      "end:https://example.com/1.jpg",
      "start:https://example.com/2.jpg",
    ]);
  });

  it("isolates an unexpected task failure from its siblings", async () => {
    const allAssets = [];
    const failed = [];
    const skipped = [];
    const queue = createDownloadQueue({
      concurrency: 2,
      execute: async (candidate, opts) => {
        if (candidate.url.includes("bad")) throw new Error("disk full");
        opts.allAssets.push({ url: candidate.url });
      },
    });

    for (const url of ["https://example.com/bad.jpg", "https://example.com/good.jpg"]) {
      queue.schedule({
        candidate: { url },
        opts: makeOpts(
          { allAssets, failed, skipped },
          { destPath: `/tmp/${url.includes("bad") ? "bad" : "good"}.jpg` },
        ),
      });
    }
    const result = await queue.drain();

    expect(result.unexpectedFailures).toBe(1);
    expect(allAssets).toEqual([{ url: "https://example.com/good.jpg" }]);
    expect(failed).toHaveLength(1);
    expect(failed[0].error).toBe("disk full");
  });

  it("keeps submission order when the limit is 1", async () => {
    const allAssets = [];
    const failed = [];
    const skipped = [];
    const starts = [];
    const queue = createDownloadQueue({
      concurrency: 1,
      execute: async (candidate, opts) => {
        starts.push(candidate.url);
        await sleep(5);
        opts.allAssets.push({ url: candidate.url });
      },
    });

    for (const index of [1, 2, 3]) {
      queue.schedule({
        candidate: { url: `https://example.com/${index}.jpg` },
        opts: makeOpts({ allAssets, failed, skipped }, { destPath: `/tmp/${index}.jpg` }),
      });
    }
    await queue.drain();

    expect(starts).toEqual([
      "https://example.com/1.jpg",
      "https://example.com/2.jpg",
      "https://example.com/3.jpg",
    ]);
    expect(queue.peak).toBe(1);
  });
});
