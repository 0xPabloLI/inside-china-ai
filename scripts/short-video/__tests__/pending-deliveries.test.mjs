import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  isProxyTokenExpiredError,
  markPendingDelivered,
  pendingEntries,
  readPendingLedger,
  recordPendingDelivery,
  retryDelayForAttempt,
} from "../lib/pending-deliveries.mjs";

describe("pending delivery ledger", () => {
  let dir;
  let file;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "pending-delivery-"));
    file = join(dir, "pending-deliveries.json");
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("detects the long-lived proxy token expiry error", () => {
    expect(
      isProxyTokenExpiredError(
        '{"code": 99991663, "message": "Temporary proxy token expired; start a new tool call"}',
      ),
    ).toBe(true);
    expect(isProxyTokenExpiredError("HTTP 500: Internal Server Error")).toBe(false);
  });

  it("records attempts with exponential backoff and filters due entries", () => {
    const t0 = new Date("2026-12-30T00:00:00Z");
    const first = recordPendingDelivery(file, {
      slug: "kiwi",
      runId: "r-1",
      error: "proxy token expired",
      now: t0,
      baseDelayMs: 60_000,
    });
    expect(first.attempts).toBe(1);
    expect(first.nextRetryAt).toBe("2026-12-30T00:01:00.000Z");
    expect(pendingEntries(file, { now: new Date("2026-12-30T00:00:30Z") })).toHaveLength(0);
    expect(pendingEntries(file, { now: new Date("2026-12-30T00:01:01Z") })).toHaveLength(1);
    expect(pendingEntries(file, { now: t0, force: true })).toHaveLength(1);

    const second = recordPendingDelivery(file, {
      slug: "kiwi",
      runId: "r-1",
      error: "still expired",
      now: new Date("2026-12-30T00:02:00Z"),
      baseDelayMs: 60_000,
    });
    expect(second.attempts).toBe(2);
    expect(second.nextRetryAt).toBe("2026-12-30T00:04:00.000Z");
    expect(retryDelayForAttempt(10)).toBeLessThanOrEqual(30 * 60_000);
  });

  it("marks a pending run delivered and hides it from due entries", () => {
    recordPendingDelivery(file, { slug: "kiwi", runId: "r-1", error: "expired" });
    markPendingDelivered(file, {
      slug: "kiwi",
      runId: "r-1",
      messageIds: ["om_1", "om_2"],
    });
    expect(readPendingLedger(file).entries[0].status).toBe("delivered");
    expect(pendingEntries(file, { force: true })).toEqual([]);
  });
});
