import { describe, it, expect } from "vitest";
import { assignAssetsToScenes, makeRelevance, RELEVANCE_SOURCE } from "../lib/asset-sourcer.mjs";

// ── Fixtures ──

const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    voiceover: "Qwen4 beats Claude at coding with six billion active parameters.",
    assetNeed: "coding benchmark chart",
  },
  {
    id: 2,
    name: "open-weights",
    visualType: "narrative",
    voiceover: "Open weights published on Hugging Face for free download.",
    assetNeed: "hugging face model page",
  },
  {
    id: 3,
    name: "context",
    visualType: "quote",
    voiceover: "Alibaba previews the architecture that will underpin Qwen4.",
  },
  { id: 4, name: "specs", visualType: "data", voiceover: "Numbers only." },
  { id: 5, name: "cta", visualType: "cta", voiceover: "Follow for more." },
  // #297 regression scene: entity-name claim (Moonshot). Token overlap
  // matches a building photo 1:1 while the visual content is irrelevant to
  // the claim's action — exactly the baidu_search-moonshot-02.jpg incident.
  {
    id: 6,
    name: "moonshot",
    visualType: "narrative",
    voiceover: "Moonshot office",
    assetNeed: "moonshot office",
  },
];

const img = (over = {}) => ({
  type: "image",
  path: "assets/new.jpg",
  url: "https://fresh.example/new.jpg",
  score: 80,
  fit: "cover",
  ...over,
});

const THRESHOLD = { relevanceThreshold: 60 };

// ── Relevance gate ──

describe("assignAssetsToScenes — relevance gate", () => {
  it("rejects a claim-bound asset whose VLM relevance is below threshold", () => {
    const assets = [
      img({ claimSceneId: 1, relevanceScore: 30, relevanceReason: "unrelated product shot" }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/below threshold/i);
  });

  it("drops text-only article references from the patch ledger (they are not media)", () => {
    // News-vertical searches push article candidates with path:null /
    // status:"text-only". Recording them as unassigned made the 2026-11-14
    // zhipu ledger read "63 sourced, 0 assigned" when only 27 were pictures.
    const result = assignAssetsToScenes(
      [
        { type: "text", status: "text-only", path: null, url: "https://example.com/article" },
        img({ claimSceneId: 2, relevanceScore: 90 }),
      ],
      scenes,
      THRESHOLD,
    );
    expect(result).toHaveLength(1);
    expect(result[0].status).toBe("assigned");
    expect(result[0].sceneId).toBe(2);
  });

  it("keeps the claim binding on a rejection so the gap ledger can name the scene (#293)", () => {
    const result = assignAssetsToScenes(
      [img({ claimSceneId: 1, relevanceScore: 30 })],
      scenes,
      THRESHOLD,
    );
    expect(result[0].status).toBe("unassigned");
    expect(result[0].claimSceneId).toBe(1);

    const unbound = assignAssetsToScenes([img({ relevanceScore: 30 })], scenes, THRESHOLD);
    expect(unbound[0].status).toBe("unassigned");
    expect(unbound[0].claimSceneId).toBeUndefined();
  });

  it("accepts at exactly the threshold (>= semantics)", () => {
    const assets = [img({ claimSceneId: 1, relevanceScore: 60, relevanceReason: "borderline" })];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("assigned");
    expect(result[0].sceneId).toBe(1);
    expect(result[0].relevanceScore).toBe(60);
    expect(result[0].relevanceSource).toBe("vlm");
    expect(result[0].relevanceReason).toBe("borderline");
  });

  it("fails closed when VLM relevance is missing (null/undefined) for a claim-bound asset", () => {
    const assets = [img({ claimSceneId: 1 })];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/fail-closed|missing/i);
  });

  it("binds claim assets to their scene and never spills to other scenes", () => {
    // Scene 1 already has manual media → binding target unavailable → unassigned
    const scenesWithManualHook = scenes.map((s) =>
      s.id === 1 ? { ...s, media: { type: "image", path: "assets/manual.jpg" } } : s,
    );
    const assets = [img({ claimSceneId: 1, relevanceScore: 90 })];
    const result = assignAssetsToScenes(assets, scenesWithManualHook, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result.find((r) => r.sceneId != null)).toBeUndefined();
  });

  it("fail-closes an unbound asset even at perfect token overlap (moonshot regression, #297)", () => {
    // VLM relevance is claim-mode-only: an asset without claimSceneId has no
    // relevance judgment, and token overlap (description vs claim wording)
    // must never substitute for it in the assignment decision. The slot
    // stays empty; mediaStrategy "asset-then-broll" fills it downstream.
    const assets = [
      img({
        path: "assets/baidu_search-moonshot-02.jpg",
        description: "Moonshot office building",
        subjects: ["moonshot", "office"],
      }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/fail-closed|claim/i);
    expect(result[0].path).toBe("assets/baidu_search-moonshot-02.jpg");
  });

  it("fail-closes unbound assets regardless of description strength (#297)", () => {
    const assets = [
      img({
        description: "hugging face model page screenshot showing open weights download",
        subjects: ["hugging face", "open weights", "model page"],
      }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result.every((r) => r.status === "unassigned")).toBe(true);
    expect(result[0].reason).toMatch(/fail-closed|claim/i);
  });

  it("still assigns a claim-bound asset that clears VLM relevance (#297 contract)", () => {
    const assets = [img({ claimSceneId: 6, relevanceScore: 85 })];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("assigned");
    expect(result[0].sceneId).toBe(6);
    expect(result[0].relevanceSource).toBe("vlm");
  });

  it("claim-bound asset targeting a NO_MEDIA_TYPES scene → unassigned", () => {
    const assets = [img({ claimSceneId: 4, relevanceScore: 90 })]; // id 4 = data
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/unavailable/i);
  });

  it("stacks the relevance gate on top of the hook score gate; fit no longer gates (#1661)", () => {
    const relevantButWeak = img({
      claimSceneId: 1,
      relevanceScore: 95,
      score: 40, // below HOOK_MIN_SCORE
      fit: "cover",
    });
    const result = assignAssetsToScenes([relevantButWeak], scenes, THRESHOLD);
    // hook rejects on score → asset should not land on hook; not eligible
    // for other scenes either (claim-bound) → unassigned
    expect(result[0].status).toBe("unassigned");

    // The fit half of the old gate followed the pack's declared body
    // composition (#963). #1661 made the hook always compose to contain, so a
    // declared-cover body no longer rejects the hook asset.
    const containAsset = img({ claimSceneId: 1, relevanceScore: 95, score: 90, fit: "contain" });
    const declaredCover = [
      { id: 1, visualType: "hook" },
      {
        id: 2,
        visualType: "narrative",
        media: { type: "video", path: "body.mp4", fit: "cover" },
      },
    ];
    const result2 = assignAssetsToScenes([containAsset], declaredCover, THRESHOLD);
    expect(result2[0].status).toBe("assigned");
    expect(result2[0].media.fit).toBe("contain");
  });
});

// ── Reused cap (online greedy) ──

describe("assignAssetsToScenes — reused cap", () => {
  // Claim-bound reused-cap probes: each asset binds to its own narrative
  // scene so the online cap counters run through the claim path (#297:
  // unbound fallback assets fail closed and can no longer carry this
  // machinery). Distinct scores pin the greedy processing order.
  const capScenes = [1, 2, 3, 4, 5].map((id) => ({
    id,
    name: `n${id}`,
    visualType: "narrative",
    voiceover: `narrative ${id}`,
    assetNeed: "",
  }));
  const claimed = (sceneId, over = {}) =>
    img({ claimSceneId: sceneId, relevanceScore: 90, ...over });
  const CAP_OPTS = {
    ...THRESHOLD,
    usedIndex: { hashes: new Set(), urls: new Set() },
  };

  it("accepts a reused asset while the running ratio stays <= 40%", () => {
    // 3 fresh first → reused 4th: (0+1)/(3+1)=0.25 <= 0.4 → accepted
    const assets = [
      claimed(1, { path: "assets/f1.jpg", score: 83 }),
      claimed(2, { path: "assets/f2.jpg", score: 82 }),
      claimed(3, { path: "assets/f3.jpg", score: 81 }),
      claimed(4, {
        path: "assets/r1.jpg",
        url: "https://old.example/1.jpg",
        reused: true,
        score: 80,
      }),
    ];
    const result = assignAssetsToScenes(assets, capScenes, CAP_OPTS);
    expect(result.filter((r) => r.status === "assigned")).toHaveLength(4);
  });

  it("rejects a reused asset that would push the ratio above 40% and keeps accepting fresh ones", () => {
    const assets = [
      claimed(1, { path: "assets/f1.jpg", score: 85 }),
      claimed(2, { path: "assets/r1.jpg", reused: true, score: 84 }), // (0+1)/(1+1)=0.5 > 0.4 → reject
      claimed(3, { path: "assets/f2.jpg", score: 83 }),
    ];
    const result = assignAssetsToScenes(assets, capScenes, CAP_OPTS);
    const byPath = Object.fromEntries(result.map((r) => [r.media?.path ?? r.path, r]));
    expect(byPath["assets/f1.jpg"].status).toBe("assigned");
    expect(byPath["assets/r1.jpg"].status).toBe("unassigned");
    expect(byPath["assets/r1.jpg"].reason).toMatch(/reuse/i);
    expect(byPath["assets/f2.jpg"].status).toBe("assigned");
  });

  it("ends with zero assignments when every candidate is reused", () => {
    const assets = [
      claimed(1, { path: "assets/r1.jpg", reused: true }),
      claimed(2, { path: "assets/r2.jpg", reused: true }),
    ];
    const result = assignAssetsToScenes(assets, capScenes, CAP_OPTS);
    expect(result.every((r) => r.status === "unassigned")).toBe(true);
  });

  it("marks reused flag on assigned entries", () => {
    const assets = [
      claimed(1, { path: "assets/f1.jpg", score: 82 }),
      claimed(2, { path: "assets/f2.jpg", score: 81 }),
      claimed(3, {
        path: "assets/r1.jpg",
        url: "https://old.example/1.jpg",
        reused: true,
        score: 80,
      }),
    ];
    const result = assignAssetsToScenes(assets, capScenes, CAP_OPTS);
    const reusedEntry = result.find((r) => r.media?.path === "assets/r1.jpg");
    expect(reusedEntry.status).toBe("assigned");
    expect(reusedEntry.reused).toBe(true);
    expect(result.filter((r) => r.reused === true)).toHaveLength(1);
  });
});

// ── makeRelevance / RELEVANCE_SOURCE contract ──

describe("makeRelevance — relevance field group factory", () => {
  it("builds the flat patch-entry field group from structured inputs", () => {
    expect(
      makeRelevance({
        score: 80,
        source: RELEVANCE_SOURCE.VLM,
        reason: "shows the benchmark chart",
        reused: false,
      }),
    ).toEqual({
      relevanceScore: 80,
      relevanceSource: "vlm",
      relevanceReason: "shows the benchmark chart",
      reused: false,
    });
  });

  it("preserves the ||-semantics: falsy reason ('' or null) becomes null", () => {
    expect(
      makeRelevance({ score: 0, source: RELEVANCE_SOURCE.VLM, reason: "", reused: true })
        .relevanceReason,
    ).toBe(null);
    expect(
      makeRelevance({ score: 0, source: RELEVANCE_SOURCE.VLM, reason: null, reused: true })
        .relevanceReason,
    ).toBe(null);
    expect(
      makeRelevance({ score: 0, source: RELEVANCE_SOURCE.VLM, reason: "x", reused: true })
        .relevanceReason,
    ).toBe("x");
  });

  it("exposes the canonical relevance sources (VLM + deterministic chart-pin)", () => {
    // #297 retired the token-overlap source; #1353 follow-up adds exactly one
    // deterministic exception — a curated-map chart asset carries no VLM
    // judgment and must not claim "vlm" as its source in the patch record.
    expect(RELEVANCE_SOURCE).toEqual({ VLM: "vlm", CHART_PIN: "chart-pin" });
  });
});

// ─── #192: mediaReject — per-scene asset rejection loop ───

describe("assignAssetsToScenes — mediaReject (#192)", () => {
  it("skips a rejected asset for the rejecting scene, assigns the next best", () => {
    const assets = [
      img({
        path: "assets/rejected.jpg",
        url: "https://x.example/r.jpg",
        claimSceneId: 2,
        relevanceScore: 90,
      }),
      img({
        path: "assets/better.jpg",
        url: "https://x.example/b.jpg",
        claimSceneId: 2,
        relevanceScore: 85,
      }),
    ];
    const rejecting = {
      ...scenes[1],
      mediaReject: { reason: "irrelevant", rejected: ["assets/rejected.jpg"] },
    };
    const result = assignAssetsToScenes(assets, [scenes[0], rejecting], THRESHOLD);
    // assets/rejected.jpg must never land on scene 2 (the rejector)
    const rejectedOnScene2 = result.find(
      (r) => r.status === "assigned" && r.sceneId === 2 && r.media?.path === "assets/rejected.jpg",
    );
    expect(rejectedOnScene2).toBeUndefined();
    // The scene still got media — the second asset
    const scene2 = result.find((r) => r.status === "assigned" && r.sceneId === 2);
    expect(scene2?.media?.path).toBe("assets/better.jpg");
  });

  it("matches rejections by URL as well as by path", () => {
    const assets = [
      img({
        path: "assets/a.jpg",
        url: "https://x.example/a.jpg",
        claimSceneId: 2,
        relevanceScore: 90,
      }),
    ];
    const rejecting = { ...scenes[1], mediaReject: { rejected: ["https://x.example/a.jpg"] } };
    const result = assignAssetsToScenes(assets, [scenes[0], rejecting], THRESHOLD);
    const onScene2 = result.find((r) => r.status === "assigned" && r.sceneId === 2);
    expect(onScene2).toBeUndefined();
  });

  it("claim-bound asset rejected by its target scene → unassigned with a reject reason", () => {
    const assets = [img({ claimSceneId: 2, relevanceScore: 90, path: "assets/rejected.jpg" })];
    const rejecting = { ...scenes[1], mediaReject: { rejected: ["assets/rejected.jpg"] } };
    const result = assignAssetsToScenes(assets, [scenes[0], rejecting], THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/mediaReject/i);
  });

  it("scenes without mediaReject are unaffected", () => {
    const assets = [img({ path: "assets/ok.jpg", claimSceneId: 2, relevanceScore: 90 })];
    const result = assignAssetsToScenes(assets, [scenes[0], scenes[1]], THRESHOLD);
    expect(result.find((r) => r.status === "assigned" && r.sceneId === 2)).toBeTruthy();
  });
});

// ── #294: borderline second pass, unavailable ≠ low, pool satisfiability ──

describe("assignAssetsToScenes — #294 relevance verdict", () => {
  it("admits a borderline candidate whose subject check matched", () => {
    const assets = [
      img({
        claimSceneId: 2,
        relevanceScore: 50,
        relevanceReason: "generic robot lab",
        relevanceCheck: {
          verdict: "match",
          reason: "visible subject is the named company's robot",
        },
      }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("assigned");
    expect(result[0].sceneId).toBe(2);
    expect(result[0].relevanceScore).toBe(50);
    expect(result[0].relevanceBand).toBe("borderline");
    expect(result[0].relevanceAdmittedBy).toBe("second-pass");
    expect(result[0].relevanceCheck).toEqual({
      verdict: "match",
      reason: "visible subject is the named company's robot",
    });
  });

  it("keeps a borderline candidate closed when the subject check said no_match", () => {
    const assets = [
      img({
        claimSceneId: 2,
        relevanceScore: 50,
        relevanceCheck: { verdict: "no_match", reason: "different subject" },
      }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/borderline/i);
    expect(result[0].reason).toMatch(/below threshold/i);
    expect(result[0].relevanceBand).toBe("borderline");
  });

  it("keeps a borderline candidate closed when the second pass failed to answer", () => {
    const assets = [img({ claimSceneId: 2, relevanceScore: 50, relevanceCheck: null })];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
  });

  it("does not read a null score as a content failure", () => {
    const assets = [img({ claimSceneId: 1, relevanceScore: null })];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].reason).toMatch(/unavailable/i);
    expect(result[0].reason).toMatch(/not a content verdict/i);
    expect(result[0].relevanceBand).toBe("unavailable");
  });

  it("marks a below-floor score as low, not unavailable", () => {
    const assets = [img({ claimSceneId: 1, relevanceScore: 0 })];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result[0].status).toBe("unassigned");
    expect(result[0].relevanceBand).toBe("low");
    expect(result[0].reason).toMatch(/low/i);
  });

  it("names the pool ceiling when every candidate for the scene is below threshold", () => {
    const assets = [
      img({ path: "assets/a.jpg", claimSceneId: 2, relevanceScore: 50 }),
      img({ path: "assets/b.jpg", claimSceneId: 2, relevanceScore: 40 }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result.every((r) => r.status === "unassigned")).toBe(true);
    for (const entry of result) {
      expect(entry.poolVerdict).toBe("unsatisfiable");
      expect(entry.poolCeiling).toBe(50);
      expect(entry.reason).toMatch(/unsatisfiable/i);
      expect(entry.reason).toMatch(/escalate/i);
    }
  });

  it("does not call the pool unsatisfiable when another candidate clears the bar", () => {
    const assets = [
      img({ path: "assets/pass.jpg", claimSceneId: 2, relevanceScore: 80 }),
      img({ path: "assets/near.jpg", claimSceneId: 2, relevanceScore: 50 }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    const assigned = result.find((r) => r.status === "assigned");
    const rejected = result.find((r) => r.status === "unassigned");
    expect(assigned.relevanceAdmittedBy).toBe("score");
    expect(rejected.reason).toMatch(/below threshold/i);
    expect(rejected.reason).not.toMatch(/unsatisfiable/i);
    expect(rejected.poolVerdict).toBe("satisfiable");
  });

  it("counts a second-pass match as pool satisfaction", () => {
    const assets = [
      img({
        path: "assets/matched.jpg",
        claimSceneId: 2,
        relevanceScore: 50,
        relevanceCheck: { verdict: "match", reason: "robot subject" },
      }),
      img({ path: "assets/other.jpg", claimSceneId: 2, relevanceScore: 45 }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    const assigned = result.find((r) => r.status === "assigned");
    const rejected = result.find((r) => r.status === "unassigned");
    expect(assigned.relevanceAdmittedBy).toBe("second-pass");
    expect(rejected.poolVerdict).toBe("satisfiable");
    expect(rejected.reason).not.toMatch(/unsatisfiable/i);
  });

  it("reports an unavailable pool when no candidate produced a score", () => {
    const assets = [
      img({ path: "assets/a.jpg", claimSceneId: 2, relevanceScore: null }),
      img({ path: "assets/b.jpg", claimSceneId: 2 }),
    ];
    const result = assignAssetsToScenes(assets, scenes, THRESHOLD);
    expect(result.every((r) => r.status === "unassigned")).toBe(true);
    for (const entry of result) {
      expect(entry.poolVerdict).toBe("unavailable");
      expect(entry.reason).toMatch(/pool/i);
      expect(entry.reason).toMatch(/unavailable/i);
    }
  });
});
