#!/usr/bin/env node
/**
 * TikTok Publish Script
 *
 * DEFAULT: Output manual publishing guide (no API call).
 *   Manual in-app publishing is required for video visibility because
 *   it enables AIGC label, trending audio, in-app editing, and geo tag —
 *   all critical algorithm-favoring signals that API publishing bypasses.
 *
 *   The AIGC label and the sound/volume are scripted: drive the same flow
 *   through `tiktok-upload-prep.mjs` (CDP against the Studio web UI) instead
 *   of doing them by hand. It fails closed on the disclosure, because TikTok
 *   cannot add the label after publishing. This API path cannot set it at all.
 *
 * --auto: Publish via Publora REST API (shows risk warning first).
 *   Flow: create draft -> get upload URL -> upload MP4 to S3 -> schedule/publish
 *
 * Usage:
 *   node scripts/short-video/publish-tiktok.mjs [options]
 *
 * Options:
 *   --video <path>      Video file (required)
 *   --content <dir>     Content pipeline ID — metadata default becomes
 *                       output/{dir}/publish/tiktok/tiktok-metadata.json (#219 T02)
 *   --metadata <path>   Metadata JSON (overrides --content default)
 *   --run <runId>      Publish from this run instead of latest (#1432 S4).
 *                       When --video lives under runs/<runId>/, that run is
 *                       used automatically unless --run overrides it.
 *   --auto              Enable API auto-publish (bypasses algorithm signals)
 *   --schedule <iso>    Schedule time (ISO 8601, e.g. 2026-08-03T12:00:00Z) [--auto only]
 *   --draft             Leave as draft (don't schedule) [--auto only]
 *   --self-only         Set viewerSetting to SELF_ONLY (for testing) [--auto only]
 *   --platform-id <id>  Override TikTok platform ID [--auto only]
 *
 * Requires (for --auto): PUBLORA_API_KEY env var OR CatPaw MCP config fallback
 */

import { readFileSync, existsSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname, resolve } from "path";
import { fileURLToPath, pathToFileURL } from "url";

import {
  buildCaption,
  buildSeriesCaption,
  buildSeriesPinnedComment,
  buildTiktokSettings,
  resolvePublishMethod,
  validateVideoFile,
  buildPendingAnalysis,
  buildManualPendingAnalysis,
  buildAnalyticsGuidance,
  buildTikTokUrl,
  buildManualPublishGuide,
  buildAutoPublishWarning,
} from "./lib/publish-utils.mjs";
import { getPlatformProfile } from "./lib/platforms/index.mjs";
import { writePendingAnalysis } from "./lib/pending-analysis.mjs";
import { INFO_LAYOUT_VERSION, layoutSignature } from "./lib/layout-signature.mjs";
import { packageFilePaths } from "./lib/platforms/generate-publish-package.mjs";
import {
  detectRunIdFromPath,
  PUBLISH_RECEIPT_STATE,
  writePublishReceipt,
} from "./lib/publish-receipt.mjs";
import { markRun, resolveRun, RUN_STATUS, updateRun } from "./lib/run-history.mjs";
import {
  detectPinnedCommentPromise,
  resolveArticleLinkReadiness,
} from "./lib/article-url-readiness.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const OUTPUT_DIR = join(__dirname, "output");

// ─── CLI args ───

const args = process.argv.slice(2);
function getArg(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}
function hasFlag(name) {
  return args.includes(`--${name}`);
}
// --content/--slug become path components later. Reject a path-shaped value
// here so a typo fails before any publish action, not after an irreversible
// post when the pending-analysis writer validates the same string.
function assertPathId(value, flag) {
  if (!value) return;
  const clean = String(value);
  const unsafe =
    clean.startsWith("/") ||
    clean.includes("\\") ||
    clean.includes("\0") ||
    clean.split("/").some((part) => part === "" || part === "." || part === "..");
  if (unsafe) {
    console.error(`❌ ${flag} must be a pipeline id, not a path: ${JSON.stringify(clean)}`);
    process.exit(1);
  }
}

const videoPath = getArg("video");
if (!videoPath) {
  console.error(
    "❌ --video flag is required. Example: --video output/kimi-sandbox/kimi-kimi-sandbox-short.mp4",
  );
  process.exit(1);
}
// Package path via the single-source builder (#219 T02): --content <dir> →
// output/{dir}/publish/tiktok/…; standalone → output/publish/tiktok/…
const contentDir = getArg("content");
assertPathId(contentDir, "--content");
const runFlag = getArg("run");

// Run-scoped package (#1432 S4): the publish package now lives inside the run
// that produced it. Precedence is explicit --run → the run named by the video
// path → latest → legacy. Inferring from the video path is deliberate: pairing
// an old render with a newer latest package is exactly how captions and videos
// drift apart. A missing output tree falls back to the legacy path so the
// "metadata not found" error stays where it was.
let publishRun = null;
if (contentDir) {
  try {
    publishRun = resolveRun({
      root: __dirname,
      slug: contentDir,
      runId: runFlag || detectRunIdFromPath(videoPath),
    });
  } catch {
    publishRun = null;
  }
}
const PUBLISH_ROOT = publishRun?.dir ?? (contentDir ? join(OUTPUT_DIR, contentDir) : OUTPUT_DIR);
const DEFAULT_METADATA = packageFilePaths({
  outputRoot: PUBLISH_ROOT,
  profile: getPlatformProfile("tiktok"),
}).metadata;
const metadataPath = getArg("metadata") || DEFAULT_METADATA;
const isAuto = hasFlag("auto");
const scheduleTime = getArg("schedule");
const isDraft = hasFlag("draft");
const isSelfOnly = hasFlag("self-only");
const platformIdOverride = getArg("platform-id");

// Series args (optional — when present, enables series caption + pinned comment)
const seriesId = getArg("series-id");
const partArg = getArg("part"); // format: "n/total" e.g. "1/3"
const prevUrl = getArg("prev-url");
const nextUrl = getArg("next-url");

// TikTok URL auto-save arg
const postSlug = getArg("slug");
assertPathId(postSlug, "--slug");
const experimentId = getArg("experiment-id");
const experimentVariant = getArg("variant");

/**
 * Best-effort layout identity for the published pack. A missing or unreadable
 * scene-data leaves the core pending-analysis schema intact; the caller still
 * gets slug + null identity fields.
 */
async function layoutMetaForSlug(slug) {
  // A pack slug is a local directory name, never a path. Reject separators and
  // traversal before it reaches the filesystem.
  if (!slug || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(slug)) return {};
  // nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
  const scenePath = join(__dirname, "content", slug, "scene-data.mjs");
  if (!existsSync(scenePath)) return {};
  try {
    const mod = await import(pathToFileURL(scenePath).href);
    const scenes = mod.scenes || mod.default?.scenes || [];
    return { layoutSignature: layoutSignature(scenes), infoLayoutVersion: INFO_LAYOUT_VERSION };
  } catch {
    return {};
  }
}

// ─── Shared: load metadata + build caption + validate video ───

/**
 * Record the publish attempt in the run it belongs to (#1432 S4). A no-op for
 * a legacy pack: there is no run to bind a receipt to, and inventing one would
 * hide the missing history. The receipt lands in `publish/receipt.json` inside
 * the run, while the manifest records its path and method for audit.
 */
function recordPublishReceipt({ method, state, postGroupId = null, publishedAt = null }) {
  if (!publishRun || !contentDir) return null;
  try {
    const written = writePublishReceipt({
      root: __dirname,
      slug: contentDir,
      runId: publishRun.runId,
      receipt: {
        publishMethod: method,
        state,
        postGroupId,
        publishedAt,
        videoPath: resolve(videoPath),
      },
    });
    if (["api"].includes(method) && state === PUBLISH_RECEIPT_STATE.PUBLISHED) {
      markRun({
        root: __dirname,
        slug: contentDir,
        runId: publishRun.runId,
        status: RUN_STATUS.PUBLISHED,
        artifacts: { publishReceipt: "publish/receipt.json" },
        meta: { postGroupId, publishMethod: method },
      });
    } else {
      updateRun({
        root: __dirname,
        slug: contentDir,
        runId: publishRun.runId,
        artifacts: { publishReceipt: "publish/receipt.json" },
        meta: { publishMethod: method, publishState: state, postGroupId },
      });
    }
    return written.path;
  } catch (error) {
    // The publish already happened (or was scheduled) by the time this runs.
    // Losing the receipt is an audit gap, not a reason to report the publish as
    // failed and invite a duplicate retry.
    console.warn(`  ⚠️  Publish receipt not recorded: ${error.message}`);
    return null;
  }
}

function preparePublishData() {
  // Read metadata
  if (!existsSync(metadataPath)) {
    console.error(`❌ Metadata not found: ${metadataPath}`);
    console.error("   Run: node scripts/short-video/generate-caption.mjs");
    process.exit(1);
  }
  const metadata = JSON.parse(readFileSync(metadataPath, "utf8"));

  // Build caption (with optional series info)
  let caption;
  let pinnedComment = null;
  if (seriesId && partArg) {
    const [partNum, totalParts] = partArg.split("/").map(Number);
    const seriesMeta = {
      seriesId,
      partNumber: partNum,
      totalParts,
      prevPartSlug: prevUrl,
      nextPartSlug: nextUrl,
    };
    caption = buildSeriesCaption(metadata, seriesMeta);
    pinnedComment = buildSeriesPinnedComment(seriesMeta);
  } else {
    caption = buildCaption(metadata);
  }

  // Validate video
  const videoValidation = validateVideoFile(videoPath);
  if (!videoValidation.valid) {
    console.error(`❌ Video: ${videoValidation.error}`);
    process.exit(1);
  }

  return { metadata, caption, pinnedComment, videoValidation };
}

// ─── Manual mode (default) ───

async function runManualMode() {
  const { metadata, caption, pinnedComment, videoValidation } = preparePublishData();

  console.log("📤 TikTok Manual Publishing Guide");
  console.log(`📋 Caption source: ${metadata.description?.substring(0, 50)}...`);
  console.log(`🎬 Video: ${(videoValidation.size / 1024 / 1024).toFixed(1)}MB`);
  console.log(`📝 Caption: ${caption.length} chars (limit: 2200)`);

  if (seriesId && partArg) {
    const [partNum, totalParts] = partArg.split("/").map(Number);
    console.log(`🏷️  Series: ${seriesId} Part ${partNum}/${totalParts}`);
  }

  // ─── Article link readiness (#429) ───
  // Final delivery stage: the article is public by now (HITL confirmed), so
  // the actual outbound links are checked here. Every consumer surface — this
  // guide's URL and the pinned comment — resolves through one seam; pure
  // builders (caption-utils) stay network-free. Policy (user verdict
  // 2026-10-19, 分级处置): unreachable (404/410/off-site) → block;
  // unknown (reset/timeout/TLS/429/suspicious 403/5xx) → degrade + warn.
  const packagePinnedComment =
    typeof metadata.pinnedComment === "string" ? metadata.pinnedComment : "";
  const readiness = await resolveArticleLinkReadiness({
    articleUrl: typeof metadata.articleUrl === "string" ? metadata.articleUrl : null,
    guideSlug: postSlug,
    pinnedComment: packagePinnedComment,
  });

  if (readiness.action === "block") {
    console.error(`\n❌ Article link readiness — publishing is blocked:`);
    console.error(`   ${readiness.error}`);
    console.error("   Fix the root cause (republish the article / correct the slug), then re-run.");
    process.exit(1);
  }

  let effectiveSlug = postSlug;
  if (readiness.action === "degrade") {
    effectiveSlug = null;
    console.log("\n⚠️  Article link could not be verified — this package ships WITHOUT it:");
    for (const warning of readiness.warnings) {
      console.log(`   • ${warning}`);
    }
    // A CTA promising the pinned comment is baked into the rendered audio —
    // a degrade cannot un-say it. User verdict 2026-10-19: warn loudly and
    // post; the operator decides whether to accept the gap or re-record.
    if (detectPinnedCommentPromise(caption)) {
      console.log("   🚨 This caption/CTA PROMISES the pinned comment but the link is being");
      console.log("      removed — the rendered video audio cannot be changed. Post only if");
      console.log("      you accept the unfulfilled promise, or re-record the CTA first.");
    }
  }

  // All videos in this pipeline use TTS (F5-TTS-MLX), so AI voice = true
  const guide = buildManualPublishGuide({
    videoPath: resolve(videoPath),
    caption,
    articleSlug: effectiveSlug,
    hasAIVoice: true,
  });
  console.log(guide);

  // Output pinned comment for series
  if (pinnedComment) {
    console.log("\n📌 Pinned Comment (copy & pin after publishing):");
    console.log("─".repeat(40));
    console.log(pinnedComment);
    console.log("─".repeat(40));
  }

  // Degraded non-series pinned comment: print the text to actually post, and
  // rewrite the package files so the on-disk package stays consistent with
  // what ships (review contract 4 — no dangling "full analysis" promise).
  // Gated on an actual change: a comment that never had a link stays silent.
  if (
    readiness.action === "degrade" &&
    readiness.pinnedComment &&
    readiness.pinnedComment !== packagePinnedComment
  ) {
    console.log("\n📌 Pinned Comment (article link removed — post THIS text):");
    console.log("─".repeat(40));
    console.log(readiness.pinnedComment);
    console.log("─".repeat(40));
    const paths = packageFilePaths({
      outputRoot: PUBLISH_ROOT,
      profile: getPlatformProfile("tiktok"),
    });
    if (existsSync(paths.pinnedComment)) {
      writeFileSync(paths.pinnedComment, readiness.pinnedComment, "utf8");
      console.log(`   📝 Rewrote ${paths.pinnedComment} without the unverified link`);
    }
    if (existsSync(paths.metadata)) {
      const rewritten = { ...metadata, pinnedComment: readiness.pinnedComment };
      writeFileSync(paths.metadata, JSON.stringify(rewritten, null, 2) + "\n", "utf8");
      console.log(`   📝 Rewrote ${paths.metadata} pinnedComment field to match`);
    }
  }

  console.log("\n💡 Tip: After publishing manually, save the TikTok URL to the post:");
  if (postSlug) {
    console.log(`   node scripts/article/set-tiktok-url.mjs --slug ${postSlug} --url <tiktok-url>`);
  } else {
    console.log("   node scripts/article/set-tiktok-url.mjs --slug <slug> --url <tiktok-url>");
  }

  // Write pending-analysis.json (#260): manual-guide publishes in-app, so the
  // guide-generation time is the best available publish-time estimate. The
  // analytics workflow flips status to "done" once the video is analyzed.
  if (!isDraft) {
    const pendingSlug = postSlug || contentDir || null;
    const publishedAt = new Date().toISOString();
    recordPublishReceipt({
      method: "manual-guide",
      state: PUBLISH_RECEIPT_STATE.GUIDE,
      publishedAt,
    });
    const pending = buildManualPendingAnalysis({
      slug: pendingSlug,
      runId: publishRun?.runId ?? null,
      videoPath: resolve(videoPath),
      publishedAt,
      ...(await layoutMetaForSlug(postSlug)),
      experimentId: experimentId || null,
      variant: experimentVariant || null,
    });
    const pendingFile = writePendingAnalysis(__dirname, {
      slug: pendingSlug,
      record: pending,
    });
    console.log(buildAnalyticsGuidance(OUTPUT_DIR, pendingFile.path));
  }
}

// ─── Auto mode (--auto flag) ───

async function runAutoMode() {
  // Show warning
  console.log(buildAutoPublishWarning());

  const { metadata, caption, pinnedComment, videoValidation } = preparePublishData();

  console.log("📤 TikTok Auto-Publish via Publora");
  console.log("=".repeat(60));
  console.log(`📋 Caption source: ${metadata.description?.substring(0, 50)}...`);
  console.log(`🎬 Video: ${(videoValidation.size / 1024 / 1024).toFixed(1)}MB`);
  console.log(`📝 Caption: ${caption.length} chars (limit: 2200)`);

  if (seriesId && partArg) {
    const [partNum, totalParts] = partArg.split("/").map(Number);
    console.log(`🏷️  Series: ${seriesId} Part ${partNum}/${totalParts}`);
  }

  // Lazy import Publora client (only needed for --auto)
  const { getApiKey, publoraPost, publoraPut, publoraGet, uploadToS3, getPlatformId } =
    await import("./lib/publora-client.mjs");

  // 1. Get API key
  const apiKey = await getApiKey();
  console.log("🔑 API key: found ✅");

  // 2. Get platform ID
  const platformId = platformIdOverride || (await getPlatformId("tiktok-", apiKey));
  console.log(`📱 TikTok platform: ${platformId}`);

  // 3. Build TikTok settings
  const tiktokSettings = buildTiktokSettings({
    viewerSetting: isSelfOnly ? "SELF_ONLY" : "PUBLIC_TO_EVERYONE",
  });
  console.log(`⚙️  Viewer: ${tiktokSettings.tiktok.viewerSetting}`);

  // 4. Step 1: Create draft
  console.log("\n📦 Step 1: Creating draft post...");
  const draft = await publoraPost(
    "/create-post",
    {
      content: caption,
      platforms: [platformId],
      platformSettings: tiktokSettings,
    },
    apiKey,
  );
  const postGroupId = draft.postGroupId;
  if (!postGroupId) {
    console.error("❌ No postGroupId returned:", draft);
    process.exit(1);
  }
  console.log(`  ✅ Draft created: ${postGroupId}`);

  // 5. Step 2: Get upload URL
  console.log("\n📦 Step 2: Getting upload URL...");
  const fileName = resolve(videoPath).split("/").pop();
  const uploadResp = await publoraPost(
    "/get-upload-url",
    {
      fileName,
      contentType: "video/mp4",
      type: "video",
      postGroupId,
    },
    apiKey,
  );
  const { uploadUrl, mediaId } = uploadResp;
  if (!uploadUrl) {
    console.error("❌ No uploadUrl returned:", uploadResp);
    process.exit(1);
  }
  console.log(`  ✅ Upload URL obtained (mediaId: ${mediaId})`);

  // 6. Step 3: Upload to S3
  console.log("\n📦 Step 3: Uploading video to S3...");
  await uploadToS3(uploadUrl, videoPath, "video/mp4");
  console.log("  ✅ Upload complete");

  // 7. Step 4: Schedule or leave as draft
  if (isDraft) {
    console.log("\n📝 Post left as draft (use --schedule to publish)");
    console.log(`   PostGroupId: ${postGroupId}`);
    console.log("   Publish later: node publish-tiktok.mjs --auto --schedule <iso>");
  } else if (scheduleTime) {
    console.log(`\n📅 Scheduling for ${scheduleTime}...`);
    await publoraPut(
      `/update-post/${postGroupId}`,
      {
        status: "scheduled",
        scheduledTime: scheduleTime,
      },
      apiKey,
    );
    console.log("  ✅ Scheduled");
  } else {
    const now = new Date().toISOString();
    console.log(`\n🚀 Scheduling for immediate publish (${now})...`);
    await publoraPut(
      `/update-post/${postGroupId}`,
      {
        status: "scheduled",
        scheduledTime: now,
      },
      apiKey,
    );
    console.log("  ✅ Published (may take a few minutes to appear)");
  }

  console.log("\n" + "=".repeat(60));
  console.log("📊 Summary:");
  console.log(`  PostGroupId: ${postGroupId}`);
  console.log(`  MediaId:     ${mediaId}`);
  console.log(`  Platform:    ${platformId}`);
  console.log(`  Caption:     ${caption.length} chars`);
  console.log(`  Video:       ${(videoValidation.size / 1024 / 1024).toFixed(1)}MB`);
  console.log("=".repeat(60));

  // 8. Publish receipt (#1432 S4) — lands in the run's own directory, so a
  // second run of the same slug cannot overwrite this run's postGroupId.
  const publishedAt = isDraft ? null : scheduleTime || new Date().toISOString();
  recordPublishReceipt({
    method: "api",
    state: isDraft
      ? PUBLISH_RECEIPT_STATE.DRAFT
      : scheduleTime
        ? PUBLISH_RECEIPT_STATE.SCHEDULED
        : PUBLISH_RECEIPT_STATE.PUBLISHED,
    postGroupId,
    publishedAt,
  });

  // 9. Write pending-analysis.json — only for non-draft
  if (!isDraft) {
    const pendingSlug = postSlug || contentDir || null;
    const pending = buildPendingAnalysis(postGroupId, publishedAt, {
      slug: pendingSlug,
      runId: publishRun?.runId ?? null,
      ...(await layoutMetaForSlug(postSlug)),
      experimentId: experimentId || null,
      variant: experimentVariant || null,
    });
    const pendingFile = writePendingAnalysis(__dirname, {
      slug: pendingSlug,
      record: pending,
    });
    console.log(buildAnalyticsGuidance(OUTPUT_DIR, pendingFile.path));
  }

  // 10. Output pinned comment for series
  if (pinnedComment) {
    console.log("\n📌 Pinned Comment (copy & pin manually):");
    console.log("─".repeat(40));
    console.log(pinnedComment);
    console.log("─".repeat(40));
  }

  // 11. Auto-save TikTok URL to post
  if (postSlug && !isDraft) {
    await autoSaveTikTokUrl(postGroupId, postSlug, apiKey, publoraGet);
  }
}

/**
 * Poll Publora get-post until TikTok status is "published", then save URL to Supabase.
 * Non-blocking: failures print warnings but don't affect exit code.
 */
async function autoSaveTikTokUrl(postGroupId, slug, apiKey, publoraGet) {
  const MAX_POLLS = 5;
  const POLL_INTERVAL_MS = 30_000;

  console.log(`\n🔗 Auto-saving TikTok URL to post "${slug}"...`);
  console.log(
    `   Polling Publora (up to ${MAX_POLLS} attempts, ${POLL_INTERVAL_MS / 1000}s interval)`,
  );

  let postedId = null;

  for (let attempt = 1; attempt <= MAX_POLLS; attempt++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));

    try {
      const resp = await publoraGet(`/get-post/${postGroupId}`, apiKey);
      const tiktokPost = resp.posts?.find((p) => p.platform === "tiktok");

      if (tiktokPost?.status === "published" && tiktokPost?.postedId) {
        postedId = tiktokPost.postedId;
        console.log(`  ✅ TikTok published! postedId: ${postedId}`);
        break;
      }

      console.log(
        `  ⏳ Attempt ${attempt}/${MAX_POLLS}: status=${tiktokPost?.status ?? "unknown"}, postedId=${tiktokPost?.postedId ?? "null"}`,
      );
    } catch (e) {
      console.log(`  ⚠️  Attempt ${attempt}/${MAX_POLLS}: poll failed — ${e.message}`);
    }
  }

  if (!postedId) {
    console.warn(`  ⚠️  Could not get TikTok postedId after ${MAX_POLLS} attempts.`);
    console.warn(`     Set the URL manually in the admin editor or run:`);
    console.warn(`     node scripts/article/set-tiktok-url.mjs --slug ${slug} --url <tiktok-url>`);
    return;
  }

  const tiktokUrl = buildTikTokUrl(postedId);

  // Save to Supabase via REST API
  try {
    const { loginAdmin, loadDotEnvFiles, getEnvVar } =
      await import("../article/lib/supabase-auth.mjs");
    const { buildAttachmentHeaders } = await import("../article/lib/attachment-utils.mjs");

    const dotenv = loadDotEnvFiles();
    const supabaseUrl = getEnvVar("SUPABASE_URL", dotenv);
    const supabaseKey = getEnvVar("SUPABASE_PUBLISHABLE_KEY", dotenv);

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY");
    }

    const auth = await loginAdmin();
    const headers = buildAttachmentHeaders(auth.access_token, supabaseKey);
    headers["Content-Type"] = "application/json";
    headers["Prefer"] = "return=minimal";

    const patchResp = await fetch(
      `${supabaseUrl}/rest/v1/posts?slug=eq.${encodeURIComponent(slug)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ tiktok_url: tiktokUrl }),
      },
    );

    if (!patchResp.ok) {
      const text = await patchResp.text();
      throw new Error(`Supabase PATCH failed: HTTP ${patchResp.status} — ${text.slice(0, 200)}`);
    }

    console.log(`  ✅ Saved tiktok_url to post "${slug}": ${tiktokUrl}`);
  } catch (e) {
    console.warn(`  ⚠️  Failed to save tiktok_url to Supabase: ${e.message}`);
    console.warn(`     The video was published successfully. Set the URL manually later.`);
  }
}

// ─── Entry point ───

// Publish HITL gate (#219 T03): the requested mode must be enabled by the
// platform profile. TikTok enables `manual-guide` (this entry point is the
// human guide; the operator publishes in-app) and `cdp` (the Studio web driver,
// the agent's default after HITL approval); `api` stays closed until
// per-platform authorization enables it (spec Implementation Decisions 4).
// This entry point still resolves `manual-guide` unless --auto asks for `api`.
// The resolved method drives the branch so future enablement of `api` only
// flips the profile, not this entry point.
// Run-scoped publish (#1432 S4): say which run the package came from, so an
// operator publishing an old render sees the binding before the irreversible
// action rather than after.
if (publishRun) {
  console.log(`🆔 Publish source: ${publishRun.runId} (${publishRun.source})`);
} else if (contentDir) {
  console.log("🆔 Publish source: legacy output tree (no run history)");
}

const publishMethod = resolvePublishMethod(getPlatformProfile("tiktok"), { auto: isAuto });

if (publishMethod === "api") {
  runAutoMode().catch((e) => {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  });
} else {
  runManualMode().catch((e) => {
    console.error(`❌ ${e.message}`);
    process.exit(1);
  });
}
