import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assertCaptionCardLayout,
  assertEnglishCaption,
  buildCaptionCard,
  cardCopyBlock,
  containsCjk,
  deliveryIdempotencyKey,
  markRecalled,
  readDeliveryLedger,
  recallCandidates,
  recordDelivery,
  resolveDeliveryConfig,
} from "../lib/feishu-delivery.mjs";

const caption =
  "AgiBot raised again at an $8.5 billion valuation, with China's National AI Fund joining.\n" +
  "It shipped 9,700 humanoid robots in H1 2026. Now comes the harder test: repeat orders.\n" +
  "Follow for more China AI news.";

const hashtags = ["#chinaai", "#agibot", "#humanoidrobot", "#embodiedai", "#robotics"];

describe("Feishu caption card", () => {
  it("copies exactly the TikTok caption and hashtags, with no headline", () => {
    const card = buildCaptionCard({ title: "AgiBot Raises Again", caption, hashtags });
    const copy = cardCopyBlock(card);
    expect(copy.startsWith(caption)).toBe(true);
    expect(copy).not.toContain("AgiBot Raises Again");
    for (const tag of hashtags) expect(copy).toContain(tag);
    expect(copy.indexOf(caption)).toBeLessThan(copy.indexOf("#chinaai"));
    expect(card.body.elements).toHaveLength(1);
    expect(card.body.elements[0].tag).toBe("interactive_container");
  });

  it("rejects any headline or content floating outside the copy block", () => {
    const card = buildCaptionCard({ caption, hashtags });
    card.body.elements.unshift({ tag: "markdown", content: "**AgiBot Raises Again**" });
    expect(() => assertCaptionCardLayout(card, { caption, hashtags })).toThrow(
      /outside the single copy block/,
    );
  });

  it("does not put hashtags in a separate body block", () => {
    const card = buildCaptionCard({ caption, hashtags });
    const body = JSON.stringify(card.body);
    const hashtagBlocks = body.split("#chinaai").length - 1;
    expect(hashtagBlocks).toBe(1);
  });

  it("accepts a card whose copy block contains caption + hashtags", () => {
    const card = buildCaptionCard({ caption, hashtags });
    expect(assertCaptionCardLayout(card, { caption, hashtags })).toContain("#agibot");
  });

  it("rejects the split-hashtag card shape that shipped on 2026-12-04", () => {
    const card = buildCaptionCard({ caption, hashtags });
    card.body.elements.push({ tag: "markdown", content: "**#chinaai #agibot**" });
    expect(() => assertCaptionCardLayout(card, { caption, hashtags })).toThrow(
      /outside the single copy block/,
    );
  });

  it("rejects a copy block that drops the hashtags", () => {
    const card = buildCaptionCard({ caption, hashtags });
    card.body.elements.find((el) => el.tag === "interactive_container").elements[0].content =
      caption;
    expect(() => assertCaptionCardLayout(card, { caption, hashtags })).toThrow(/missing hashtags/);
  });

  it("rejects Chinese copy", () => {
    expect(containsCjk("智元完成新融资")).toBe(true);
    expect(() => buildCaptionCard({ caption: "智元完成新融资。", hashtags })).toThrow(
      /English-only/,
    );
  });

  it("rejects currency labels", () => {
    expect(() =>
      buildCaptionCard({
        caption: "AgiBot raised at an RMB 60B valuation.",
        hashtags,
      }),
    ).toThrow(/currency label/);
  });

  it("allows a $ amount with no currency label", () => {
    expect(() => assertEnglishCaption({ title: "AgiBot", copy: "It raised $8.5B." })).not.toThrow();
  });
});

describe("delivery switch", () => {
  it("defaults to auto when a chat id exists", () => {
    expect(resolveDeliveryConfig({ FEISHU_CHAT_ID: "oc_x" })).toMatchObject({
      mode: "auto",
      chatId: "oc_x",
      identity: "user",
    });
  });

  it("defaults to off without a chat id", () => {
    expect(resolveDeliveryConfig({}).mode).toBe("off");
  });

  it("honours an explicit off", () => {
    expect(resolveDeliveryConfig({ FEISHU_CHAT_ID: "oc_x", FEISHU_DELIVERY: "off" }).mode).toBe(
      "off",
    );
  });

  it("rejects an unknown mode", () => {
    expect(() => resolveDeliveryConfig({ FEISHU_DELIVERY: "yes" })).toThrow(/FEISHU_DELIVERY/);
  });
});

describe("delivery ledger", () => {
  it("records the latest pair and returns the previous one", () => {
    const dir = mkdtempSync(join(tmpdir(), "feishu-ledger-"));
    const file = join(dir, "ledger.json");
    try {
      expect(readDeliveryLedger(file).deliveries).toEqual({});
      const first = recordDelivery(file, {
        slug: "agibot-funding-600b",
        runId: "r-1",
        chatId: "oc_x",
        messageIds: ["m1", "m2"],
        title: "AgiBot",
      });
      expect(first).toBeNull();
      const second = recordDelivery(file, {
        slug: "agibot-funding-600b",
        runId: "r-2",
        chatId: "oc_x",
        messageIds: ["m3", "m4"],
        title: "AgiBot v2",
      });
      expect(second.messageIds).toEqual(["m1", "m2"]);
      expect(readDeliveryLedger(file).deliveries["agibot-funding-600b"].messageIds).toEqual([
        "m3",
        "m4",
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps a failed-recall backlog for the next delivery", () => {
    const dir = mkdtempSync(join(tmpdir(), "feishu-ledger-"));
    const file = join(dir, "ledger.json");
    try {
      recordDelivery(file, {
        slug: "x",
        runId: "r-1",
        chatId: "oc_x",
        messageIds: ["m1", "m2"],
        title: "X",
        pendingRecall: ["s1", "s2"],
      });
      expect(recallCandidates(readDeliveryLedger(file).deliveries.x)).toEqual([
        "m1",
        "m2",
        "s1",
        "s2",
      ]);
      markRecalled(file, "x", ["m1", "s1"]);
      expect(readDeliveryLedger(file).deliveries.x.pendingRecall).toEqual(["s2"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps idempotency keys under the Feishu 50-character ceiling", () => {
    const key = deliveryIdempotencyKey({
      slug: "a".repeat(60),
      runId: "r-20261202T062715-da776d",
      kind: "video",
    });
    expect(key.length).toBeLessThanOrEqual(50);
  });
});
