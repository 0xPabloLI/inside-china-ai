#!/usr/bin/env node
/**
 * Deliver one finished short video to Feishu: video first, then one English
 * caption card whose copy block contains caption + hashtags. After both sends
 * succeed, recall the previous pair for the same slug.
 *
 * Usage:
 *   node feishu-deliver.mjs --content agibot-funding-600b [--run r-...] [--dry-run]
 *
 * Exit codes:
 *   0 delivered/skipped, 1 hard failure. A missing chat id is a skip (0); a
 *   configured chat with lark-cli missing is a failure so the operator notices.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FFMPEG_BIN, FFPROBE_BIN } from "./lib/ffmpeg-bins.mjs";
import { loadEnv } from "./lib/load-env.mjs";
import { resolveRun } from "./lib/run-history.mjs";
import { resolveOutputVideo } from "./lib/assemble.mjs";
import { packageFilePaths } from "./lib/platforms/generate-publish-package.mjs";
import { getPlatformProfile } from "./lib/platforms/index.mjs";
import { summarizeReport, verifyRenderSubtitles } from "./lib/render-subtitles.mjs";
import {
  assertCaptionCardLayout,
  buildCaptionCard,
  deliveryIdempotencyKey,
  markRecalled,
  readDeliveryLedger,
  recallCandidates,
  recordDelivery,
  resolveDeliveryConfig,
  runLarkWithRetry,
  shouldSkipDelivery,
} from "./lib/feishu-delivery.mjs";

loadEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const args = process.argv.slice(2);
function getArg(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
}

const contentDir = getArg("content");
if (!contentDir) {
  console.error("❌ --content is required");
  process.exit(1);
}
const dryRun = args.includes("--dry-run");
const force = args.includes("--force");
const noRecall = args.includes("--no-recall");

function hasLarkCli() {
  try {
    execFileSync("which", ["lark-cli"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function runLark(cliArgs, { cwd } = {}) {
  return runLarkWithRetry(
    () => {
      const stdout = execFileSync("lark-cli", cliArgs, {
        cwd,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let parsed;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        throw new Error(`lark-cli returned non-JSON output: ${stdout.slice(0, 400)}`);
      }
      if (parsed.ok === false) {
        throw new Error(parsed.error?.message || parsed.msg || "lark-cli request failed");
      }
      return parsed.data ?? parsed;
    },
    {
      onRetry: ({ attempt, maxAttempts, delayMs, error }) => {
        const firstLine = String(error?.message ?? error).split("\n")[0];
        console.warn(
          `  ↻ lark-cli ${cliArgs[0]} ${cliArgs[1] ?? ""} failed transiently (attempt ${attempt}/${maxAttempts}): ${firstLine} — retrying in ${delayMs}ms`,
        );
      },
    },
  );
}

function probeDurationMs(videoPath) {
  try {
    const raw = execFileSync(
      FFPROBE_BIN,
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", videoPath],
      { encoding: "utf8" },
    ).trim();
    const seconds = Number.parseFloat(raw);
    return Number.isFinite(seconds) ? Math.round(seconds * 1000) : undefined;
  } catch {
    return undefined;
  }
}

function ensureCover(videoPath, coverPath) {
  if (existsSync(coverPath)) return coverPath;
  execFileSync(
    FFMPEG_BIN,
    ["-y", "-ss", "0.3", "-i", videoPath, "-frames:v", "1", "-q:v", "2", coverPath],
    { stdio: "ignore" },
  );
  return coverPath;
}

/** The burn-in artifact is the gate's expectation; no subtitle file means the gate cannot run. */
function resolveSubtitlesForGate(runDir) {
  for (const name of ["subtitles.ass", "subtitles.srt"]) {
    const candidate = join(runDir, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function sendMedia({ chatId, identity, videoPath, coverPath, idempotencyKey }) {
  const fileName = basename(videoPath);
  const fileResult = runLark(
    [
      "im",
      "files",
      "create",
      "--as",
      identity,
      "--data",
      JSON.stringify({
        file_name: fileName,
        file_type: "mp4",
        duration: probeDurationMs(videoPath),
      }),
      "--file",
      `./${fileName}`,
    ],
    { cwd: dirname(videoPath) },
  );
  const imageResult = runLark(
    [
      "im",
      "images",
      "create",
      "--as",
      identity,
      "--data",
      JSON.stringify({ image_type: "message" }),
      "--file",
      `./${basename(coverPath)}`,
    ],
    { cwd: dirname(coverPath) },
  );
  const fileKey = fileResult.file_key;
  const imageKey = imageResult.image_key;
  if (!fileKey || !imageKey) {
    throw new Error("lark-cli upload did not return file_key/image_key");
  }
  const sent = runLark([
    "im",
    "+messages-send",
    "--as",
    identity,
    "--chat-id",
    chatId,
    "--msg-type",
    "media",
    "--content",
    JSON.stringify({ file_key: fileKey, image_key: imageKey }),
    "--idempotency-key",
    idempotencyKey,
  ]);
  return { messageId: sent.message_id, fileKey, imageKey };
}

function sendCard({ chatId, identity, card, idempotencyKey }) {
  const sent = runLark([
    "im",
    "+messages-send",
    "--as",
    identity,
    "--chat-id",
    chatId,
    "--msg-type",
    "interactive",
    "--content",
    JSON.stringify(card),
    "--idempotency-key",
    idempotencyKey,
  ]);
  return sent.message_id;
}

function recall({ identity, messageId }) {
  runLark([
    "im",
    "messages",
    "delete",
    "--as",
    identity,
    "--params",
    JSON.stringify({ message_id: messageId }),
    "--yes",
  ]);
}

async function main() {
  const metaMod = await importMeta(contentDir);
  const meta = metaMod?.meta ?? null;
  const pipelineId = meta?.pipelineId || contentDir;
  const run = resolveRun({ root: __dirname, slug: pipelineId, runId: getArg("run") });
  const runId = run.runId ?? "legacy";
  const subject = meta?.subject;
  const filePrefix = subject && subject !== pipelineId ? `${subject}-${pipelineId}` : pipelineId;
  const videoPath = resolveOutputVideo(run.dir, filePrefix);
  if (!existsSync(videoPath)) {
    throw new Error(`Finished video not found: ${videoPath}`);
  }

  const profile = getPlatformProfile("tiktok");
  const paths = packageFilePaths({ outputRoot: run.dir, profile });
  const metadata = JSON.parse(readFileSync(paths.metadata, "utf8"));
  const caption = String(metadata.description ?? "").trim();
  const hashtags = Array.isArray(metadata.hashtags) ? metadata.hashtags : [];
  const card = buildCaptionCard({ caption, hashtags });
  assertCaptionCardLayout(card, { caption, hashtags });

  const ledgerFile = join(__dirname, "output", pipelineId, "publish", "feishu-deliveries.json");
  const config = resolveDeliveryConfig();
  const previous = readDeliveryLedger(ledgerFile).deliveries[pipelineId] ?? null;

  const summary = {
    ok: true,
    pipelineId,
    runId,
    videoPath,
    ledgerFile,
    dryRun,
    skipped: null,
    videoMessageId: null,
    cardMessageId: null,
    renderSubtitleGate: null,
    recalled: [],
  };

  if (dryRun) {
    summary.card = card;
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  if (config.mode === "off") {
    summary.skipped = "FEISHU_DELIVERY=off";
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  if (!config.chatId) {
    summary.ok = false;
    summary.skipped = "FEISHU_CHAT_ID is not set";
    console.log(JSON.stringify(summary, null, 2));
    process.exitCode = 1;
    return;
  }
  if (!hasLarkCli()) {
    summary.ok = false;
    summary.skipped = "lark-cli is not installed";
    console.log(JSON.stringify(summary, null, 2));
    process.exitCode = 1;
    return;
  }
  if (shouldSkipDelivery({ file: ledgerFile, slug: pipelineId, runId, force })) {
    summary.skipped = `run ${runId} already delivered`;
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  // #1782: the timeline can pass while the burn-in drops cues. Verify the
  // encoded pixels before touching the chat; a failure must not send and must
  // not recall the previous version (recall stays after a successful send).
  const subtitlesPath = resolveSubtitlesForGate(run.dir);
  if (!subtitlesPath) {
    throw new Error(
      `no subtitles.ass/.srt in ${run.dir}; refusal is deliberate — the render-subtitle gate cannot verify a burn-in it cannot name`,
    );
  }
  const renderSubtitleGate = await verifyRenderSubtitles({
    videoPath,
    subtitlesPath,
    outDir: join(run.dir, "render-subtitles"),
  });
  summary.renderSubtitleGate = summarizeReport(renderSubtitleGate);
  if (!renderSubtitleGate.ok) {
    summary.ok = false;
    summary.skipped = `render-subtitle gate failed: ${renderSubtitleGate.reason}`;
    console.log(JSON.stringify(summary, null, 2));
    process.exitCode = 1;
    return;
  }

  writeFileSync(join(paths.dir, "feishu-caption-card.json"), `${JSON.stringify(card, null, 2)}\n`);

  // A forced resend needs a fresh idempotency key. Reusing slug+runId+kind after
  // a recall returns the recalled message ids instead of creating a new pair.
  const deliveryNonce = force ? `-retry-${Date.now().toString(36)}` : "";
  const deliveryRunId = `${runId}${deliveryNonce}`;

  const coverPath = ensureCover(videoPath, join(run.dir, "cover.jpg"));
  const video = sendMedia({
    chatId: config.chatId,
    identity: config.identity,
    videoPath,
    coverPath,
    idempotencyKey: deliveryIdempotencyKey({
      slug: pipelineId,
      runId: deliveryRunId,
      kind: "video",
    }),
  });
  summary.videoMessageId = video.messageId;

  const cardMessageId = sendCard({
    chatId: config.chatId,
    identity: config.identity,
    card,
    idempotencyKey: deliveryIdempotencyKey({
      slug: pipelineId,
      runId: deliveryRunId,
      kind: "card",
    }),
  });
  summary.cardMessageId = cardMessageId;

  const pendingRecall = noRecall ? [] : recallCandidates(previous);
  recordDelivery(ledgerFile, {
    slug: pipelineId,
    runId,
    chatId: config.chatId,
    messageIds: [video.messageId, cardMessageId],
    pendingRecall,
  });

  if (!noRecall) {
    const recalled = [];
    for (const oldId of pendingRecall) {
      try {
        recall({ identity: config.identity, messageId: oldId });
        summary.recalled.push(oldId);
        recalled.push(oldId);
      } catch (error) {
        summary.recallWarnings = summary.recallWarnings ?? [];
        summary.recallWarnings.push({ messageId: oldId, error: String(error.message ?? error) });
      }
    }
    if (recalled.length > 0) markRecalled(ledgerFile, pipelineId, recalled);
  }

  console.log(JSON.stringify(summary, null, 2));
}

async function importMeta(content) {
  const metaPath = join(__dirname, "content", content, "meta.mjs");
  const mod = await import(`file://${metaPath}`);
  return mod;
}

main().catch((error) => {
  console.error(`❌ Feishu delivery failed: ${error.message}`);
  process.exit(1);
});
