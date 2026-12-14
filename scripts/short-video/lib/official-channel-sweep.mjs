/**
 * Official-channel sweep contract (2026-12-14).
 *
 * The RayNeo iO+ pack shipped five stills, every one of them a media repost of
 * a vendor slide deck — the official launch livestream, the Weibo recap and
 * the Bilibili recap were never opened. `videoFit` fell to 3 and the cut had
 * to be an `explainer` with a generated background standing in for footage,
 * even though real optics footage existed the whole time.
 *
 * The cause is ordering, not effort: image/general search answers fast and
 * always returns *something*, so the sweep of channels that actually hold
 * motion never happened. This gate makes that sweep a recorded precondition
 * for any stills-only pack.
 *
 * Contract, one file per pack: `content/<slug>/official-sweep.json`
 *
 *   {
 *     "version": 1,
 *     "contentId": "rayneo-ioplus",
 *     "sweptAt": "2026-12-14",
 *     "channels": [
 *       { "channel": "official-site", "url": "...", "result": "no-product-page", "note": "..." },
 *       { "channel": "official-youtube", "url": "...", "result": "no-coverage", "note": "..." },
 *       { "channel": "official-cn-social", "url": "...", "result": "motion-available", "note": "..." },
 *       { "channel": "press-kit", "url": "...", "result": "stills-only", "note": "..." }
 *     ],
 *     "conclusion": "motion-available" | "stills-only-confirmed"
 *   }
 *
 * A pack that uses at least one video scene is exempt: the gate answers the
 * question "did you look where motion lives before settling for stills", and a
 * pack already carrying motion has answered it. A stills-only pack must have
 * all four channels recorded with a URL, a note and a decided result, and
 * `stills-only-confirmed` is only legal when no channel reported motion.
 *
 * `unchecked` is the template default and fails on purpose: an empty record
 * must not read as a completed sweep.
 */

// Decided 2026-12-14 (RayNeo post-mortem); effective for packs created the day
// after, so the pack that motivated the rule is not retroactively blocked.
const SWEEP_POLICY_DATE = "2026-12-15";

/** The four entry points that carry official motion, in the order to try them. */
export const SWEEP_CHANNELS = [
  {
    id: "official-site",
    label: "官方产品页",
    hint: "vendor site product/launch page — hero film, spec animation, 360 spin",
  },
  {
    id: "official-youtube",
    label: "官方 YouTube",
    hint: "official channel trailers, launch stream VOD, hands-on reels",
  },
  {
    id: "official-cn-social",
    label: "官方中文社媒",
    hint: "Bilibili / Weibo / Douyin official account — launch replay, 亮点回顾 cut",
  },
  {
    id: "press-kit",
    label: "Press kit",
    hint: "newsroom / brand assets / media kit — b-roll and product films",
  },
];

export const CHANNEL_IDS = SWEEP_CHANNELS.map((channel) => channel.id);

/** `unchecked` is intentionally not a pass value. */
export const SWEEP_RESULTS = [
  "motion-available",
  "stills-only",
  "no-coverage",
  "no-product-page",
  "blocked",
  "unchecked",
];

const MOTION_RESULTS = new Set(["motion-available"]);
const STILL_ONLY_RESULTS = new Set(["stills-only", "no-coverage", "no-product-page", "blocked"]);

const SWEEP_CONCLUSIONS = ["motion-available", "stills-only-confirmed"];

export function sweepPath(contentDirAbs) {
  return `${contentDirAbs}/official-sweep.json`;
}

/** A pack exempts itself by using motion, not by declaring an exemption. */
function hasMotionScene(scenes) {
  return (scenes ?? []).some((scene) => scene?.media?.type === "video");
}

/**
 * Validate one sweep record. Pure: takes the parsed JSON, returns rows.
 * @returns {Array<{level:"pass"|"warn"|"fail", check:string, detail:string, fix?:string}>}
 */
export function auditSweepRecord(record) {
  const rows = [];
  if (!record || typeof record !== "object") {
    return [
      {
        level: "fail",
        check: "Official sweep record",
        detail: "official-sweep.json is not a JSON object",
        fix: "Re-run `node scripts/short-video/official-sweep.mjs init --content <slug>`",
      },
    ];
  }

  const channels = Array.isArray(record.channels) ? record.channels : [];
  const byId = new Map(channels.map((entry) => [entry?.channel, entry]));

  const missing = CHANNEL_IDS.filter((id) => !byId.has(id));
  const unknown = channels
    .map((entry) => entry?.channel)
    .filter((id) => id && !CHANNEL_IDS.includes(id));

  if (missing.length > 0) {
    rows.push({
      level: "fail",
      check: "Official sweep coverage",
      detail: `未记录渠道：${missing.join(", ")}`,
      fix: SWEEP_CHANNELS.filter((channel) => missing.includes(channel.id))
        .map((channel) => `${channel.id} (${channel.label}): ${channel.hint}`)
        .join(" | "),
    });
  }
  if (unknown.length > 0) {
    rows.push({
      level: "warn",
      check: "Official sweep coverage",
      detail: `未知渠道 ID 被忽略：${unknown.join(", ")}`,
    });
  }

  for (const id of CHANNEL_IDS) {
    const entry = byId.get(id);
    if (!entry) continue;
    const label = SWEEP_CHANNELS.find((channel) => channel.id === id)?.label ?? id;
    const result = entry.result;

    if (!SWEEP_RESULTS.includes(result)) {
      rows.push({
        level: "fail",
        check: `Sweep · ${label}`,
        detail: `result 非法：${result ?? "(缺失)"}`,
        fix: `允许值：${SWEEP_RESULTS.join(" / ")}`,
      });
      continue;
    }
    if (result === "unchecked") {
      rows.push({
        level: "fail",
        check: `Sweep · ${label}`,
        detail: "还没查（unchecked）",
        fix: `打开该渠道确认有没有可用动态，再用 official-sweep.mjs record 写入结果`,
      });
      continue;
    }
    if (!entry.url) {
      rows.push({
        level: "fail",
        check: `Sweep · ${label}`,
        detail: `result=${result} 但没有 url`,
        fix: "写下你实际打开的那个页面地址；没有地址的结果无法复核",
      });
      continue;
    }
    if (!String(entry.note ?? "").trim()) {
      rows.push({
        level: "fail",
        check: `Sweep · ${label}`,
        detail: `result=${result} 但没有 note`,
        fix: "一句话说明看到了什么（有片/只有图/页面不存在/被登录墙挡住）",
      });
      continue;
    }
    rows.push({
      level: "pass",
      check: `Sweep · ${label}`,
      detail: `${result} — ${entry.note}`,
    });
  }

  if (missing.length === 0) {
    const results = CHANNEL_IDS.map((id) => byId.get(id)?.result);
    const decided = results.every((result) => result && result !== "unchecked");
    const motion = results.filter((result) => MOTION_RESULTS.has(result));

    if (decided && motion.length > 0 && record.conclusion !== "motion-available") {
      const holders = CHANNEL_IDS.filter((id) => MOTION_RESULTS.has(byId.get(id)?.result))
        .map(
          (id) =>
            `${SWEEP_CHANNELS.find((channel) => channel.id === id)?.label}(${byId.get(id)?.url})`,
        )
        .join(", ");
      rows.push({
        level: "fail",
        check: "Official sweep conclusion",
        detail: `渠道里已有官方动态（motion-available），但 conclusion=${record.conclusion ?? "(缺失)"}`,
        fix: `下载并用于 scene 后再收口。可用动态来自：${holders}`,
      });
    }

    if (
      decided &&
      motion.length === 0 &&
      record.conclusion === "stills-only-confirmed" &&
      !results.every((result) => STILL_ONLY_RESULTS.has(result))
    ) {
      rows.push({
        level: "warn",
        check: "Official sweep conclusion",
        detail: "stills-only-confirmed 但存在未归类结果",
      });
    }
  }

  if (record.conclusion != null && !SWEEP_CONCLUSIONS.includes(record.conclusion)) {
    rows.push({
      level: "fail",
      check: "Official sweep conclusion",
      detail: `conclusion 非法：${record.conclusion}`,
      fix: `允许值：${SWEEP_CONCLUSIONS.join(" / ")}（由 record 自动推导，不要手写）`,
    });
  }

  if (!record.sweptAt) {
    rows.push({
      level: "warn",
      check: "Official sweep date",
      detail: "缺 sweptAt",
      fix: "写 ISO 日期，便于判断这份扫描是否已过期",
    });
  }

  return rows;
}

/**
 * Preflight gate. Fails a stills-only pack that has no completed official
 * sweep; exempts packs that already carry motion; warns (never blocks) packs
 * created before the policy date so old re-renders stay possible.
 */
export function checkOfficialChannelSweep({ scenes, meta, contentDirAbs, fileExists, readFile }) {
  if (hasMotionScene(scenes)) {
    return {
      applies: false,
      rows: [
        {
          level: "pass",
          check: "Official channel sweep",
          detail: "包内已有动态素材，无需扫描记录",
        },
      ],
    };
  }

  const createdAt = String(meta?.createdAt ?? "");
  // No `createdAt` means a fixture or a pack older than the field itself; both
  // predate the rule, so they warn instead of failing shut.
  const prePolicy = !createdAt || createdAt < SWEEP_POLICY_DATE;
  const path = sweepPath(contentDirAbs);

  if (!fileExists(path)) {
    return {
      applies: true,
      rows: [
        {
          level: prePolicy ? "warn" : "fail",
          check: "Official channel sweep",
          detail: `纯静态图包缺 official-sweep.json${prePolicy ? `（旧包 ${createdAt || "无 createdAt"}，仅告警）` : ""}`,
          fix: `先在四个官方入口各查一遍：${SWEEP_CHANNELS.map((channel) => channel.label).join(" → ")}；用 \`node scripts/short-video/official-sweep.mjs init --content <slug>\` 建记录`,
        },
      ],
    };
  }

  let record;
  try {
    record = JSON.parse(readFile(path));
  } catch (error) {
    return {
      applies: true,
      rows: [
        {
          level: "fail",
          check: "Official channel sweep",
          detail: `official-sweep.json 解析失败：${error.message}`,
          fix: "修 JSON 语法或重新 init",
        },
      ],
    };
  }

  const rows = auditSweepRecord(record);

  // The pack has no motion scene, so a record that admits official motion is
  // an admission, not a clearance: the footage was found and skipped.
  if (record?.conclusion === "motion-available") {
    const holders = (record.channels ?? [])
      .filter((entry) => MOTION_RESULTS.has(entry?.result))
      .map(
        (entry) =>
          `${SWEEP_CHANNELS.find((channel) => channel.id === entry.channel)?.label ?? entry.channel}(${entry.url})`,
      )
      .join(", ");
    rows.push({
      level: "fail",
      check: "Official sweep outcome",
      detail: "扫描记录承认有官方动态，但整包没有任何 video scene",
      fix: `把该动态下载并用于 scene；确实不可下载时改记 blocked/stills-only 并写明原因。动态来源：${holders}`,
    });
  }

  if (prePolicy) {
    for (const row of rows) {
      if (row.level === "fail") row.level = "warn";
    }
  }
  return { applies: true, rows };
}

/** New-record template: every channel undecided, conclusion absent. */
export function emptySweepRecord(contentId, sweptAt = new Date().toISOString().slice(0, 10)) {
  return {
    version: 1,
    contentId,
    sweptAt,
    channels: SWEEP_CHANNELS.map((channel) => ({
      channel: channel.id,
      url: "",
      result: "unchecked",
      note: "",
    })),
    conclusion: null,
  };
}

/**
 * Apply one recorded channel result and re-derive the conclusion, so the file
 * cannot claim `stills-only-confirmed` while a channel says otherwise.
 */
export function applyChannelResult(record, { channel, result, url, note }) {
  if (!CHANNEL_IDS.includes(channel)) {
    throw new Error(`unknown channel: ${channel} (expected ${CHANNEL_IDS.join(", ")})`);
  }
  if (!SWEEP_RESULTS.includes(result)) {
    throw new Error(`unknown result: ${result} (expected ${SWEEP_RESULTS.join(", ")})`);
  }
  const next = {
    ...record,
    channels: (record.channels ?? []).map((entry) =>
      entry.channel === channel ? { ...entry, channel, result, url, note } : entry,
    ),
  };
  if (!(next.channels ?? []).some((entry) => entry.channel === channel)) {
    next.channels.push({ channel, result, url, note });
  }
  const decided = CHANNEL_IDS.every((id) =>
    next.channels.find((entry) => entry.channel === id && entry.result !== "unchecked"),
  );
  next.conclusion = decided
    ? next.channels.some((entry) => MOTION_RESULTS.has(entry.result))
      ? "motion-available"
      : "stills-only-confirmed"
    : null;
  return next;
}

/** Human-readable one-liner for logs and PR bodies. */
export function formatSweepSummary(record) {
  const channels = record?.channels ?? [];
  const parts = SWEEP_CHANNELS.map((channel) => {
    const entry = channels.find((row) => row.channel === channel.id);
    return `${channel.id}=${entry?.result ?? "missing"}`;
  });
  return `${parts.join(" ")} conclusion=${record?.conclusion ?? "pending"}`;
}
