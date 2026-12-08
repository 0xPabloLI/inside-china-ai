#!/usr/bin/env node
/**
 * tiktok-access-log — 自动化访问 TikTok 的台账 CLI。
 *
 * 用法：
 *   node scripts/short-video/tiktok-access-log.mjs add \
 *     --purpose studio-data --pages "https://www.tiktok.com/tiktokstudio/content" \
 *     --actions read --account @chinaainews --profile ~/chrome-tiktok-profile --port 9229 \
 *     --result ok --note "核对 12-07 那条 0 播的状态字段"
 *
 *   node scripts/short-video/tiktok-access-log.mjs list [--last 20] [--json]
 *   node scripts/short-video/tiktok-access-log.mjs render        # 重新生成 docs/tiktok/access-log.md
 *   node scripts/short-video/tiktok-access-log.mjs check-url <url> # 判断该 URL 是否允许在 TikTok profile 打开
 *
 * 约定：任何自动化在打开 TikTok 之前先 add 一条（result 先记 "partial"），结束后用
 * `add --note "..."` 补最终结论；或一次 add 记完整结论。宁可多记，不要漏记。
 */

import {
  ACTIONS,
  PURPOSES,
  appendAccess,
  readAccess,
  writeMarkdown,
} from "./lib/tiktok-access-log.mjs";
import { checkTikTokProfileUrl } from "./lib/tiktok-profile-guard.mjs";

const [cmd, ...rest] = process.argv.slice(2);

function parseFlags(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

function usage() {
  console.log(`用法:
  add --purpose <${PURPOSES.join("|")}> [--pages a,b] [--actions ${ACTIONS.join(",")}]
      [--account @handle] [--profile path] [--port 9229] [--writes] [--result ok|error|partial]
      [--note "..."] [--actor agent] [--ts ISO]
  list [--last N] [--json]
  render
  check-url <url>`);
}

if (!cmd || cmd === "--help" || cmd === "-h") {
  usage();
  process.exit(cmd ? 0 : 1);
}

if (cmd === "add") {
  const f = parseFlags(rest);
  if (!f.purpose) {
    console.error("缺少 --purpose");
    usage();
    process.exit(1);
  }
  const rec = appendAccess({
    purpose: String(f.purpose),
    pages: f.pages
      ? String(f.pages)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    actions: f.actions
      ? String(f.actions)
          .split(",")
          .map((s) => s.trim())
      : ["read"],
    account: f.account ? String(f.account) : undefined,
    profile: f.profile ? String(f.profile) : undefined,
    port: f.port ? Number(f.port) : undefined,
    writes: Boolean(f.writes),
    result: f.result ? String(f.result) : "ok",
    note: f.note ? String(f.note) : "",
    actor: f.actor ? String(f.actor) : undefined,
    ts: f.ts ? String(f.ts) : undefined,
  });
  console.log(`✅ logged: ${rec.ts} ${rec.purpose} ${rec.account} ${rec.result}`);
  process.exit(0);
}

if (cmd === "list") {
  const f = parseFlags(rest);
  const rows = readAccess({ last: f.last ? Number(f.last) : 0 });
  if (f.json) {
    console.log(JSON.stringify(rows, null, 2));
    process.exit(0);
  }
  if (!rows.length) {
    console.log("（空）");
    process.exit(0);
  }
  for (const r of rows) {
    console.log(
      `${r.ts} | ${r.purpose.padEnd(14)} | ${r.account.padEnd(14)} | ${r.result.padEnd(7)} | ${r.writes ? "W" : "-"} | ${r.note}`,
    );
  }
  process.exit(0);
}

if (cmd === "render") {
  const rows = readAccess();
  const p = writeMarkdown(rows);
  console.log(`✅ rendered ${rows.length} rows → ${p}`);
  process.exit(0);
}

if (cmd === "check-url") {
  const url = rest[0];
  if (!url) {
    console.error("缺少 url");
    process.exit(1);
  }
  const v = checkTikTokProfileUrl(url);
  console.log(`${v.allowed ? "✅ allowed" : "⛔ blocked"} — ${v.reason}`);
  process.exit(v.allowed ? 0 : 1);
}

usage();
process.exit(1);
