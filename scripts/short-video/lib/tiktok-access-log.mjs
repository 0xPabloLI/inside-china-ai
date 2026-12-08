/**
 * tiktok-access-log — 自动化访问 TikTok 的访问台账（SSOT: JSONL，渲染件: MD）。
 *
 * 为什么存在：0 播/限流类问题无法回溯"当时谁在什么时候用什么身份访问了什么页面"，
 * 事后只能靠记忆。把每次自动化访问落成一行，后续才能把"账号动作"和"播放异常"对齐比较。
 *
 * 边界：只记录事实（时间、身份、profile、页面、动作、结果），不记录推测；
 * 不做任何拦截判断——拦截规则在 tiktok-profile-guard.mjs，两者互不依赖。
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../../..");
const LOG_PATH = resolve(REPO_ROOT, "docs/tiktok/access-log.jsonl");
const MD_PATH = resolve(REPO_ROOT, "docs/tiktok/access-log.md");

/** 允许的访问目的。新增目的时同步 docs/tiktok/tiktok-access-log.md 的表头说明。 */
export const PURPOSES = [
  "studio-data", // 只读：创作中心数据、作品列表、草稿箱、数据分析
  "draft-upload", // 写：把成片/文案塞进草稿箱
  "publish-verify", // 只读：发布后核对状态、播放、是否草稿
  "login", // 登录/掉线重登
  "research", // 公开内容浏览（竞品、趋势、标签）——只允许在通用 profile 上做
  "other",
];

export const ACTIONS = ["read", "draft-save", "upload", "click", "login", "logout"];

function ensureDir(file) {
  mkdirSync(dirname(file), { recursive: true });
}

function nowIso() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? "+" : "-";
  const hh = pad(Math.floor(Math.abs(off) / 60));
  const mm = pad(Math.abs(off) % 60);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${hh}:${mm}`
  );
}

/**
 * 追加一条访问记录。
 * @param {object} entry
 * @param {string} entry.purpose  PURPOSES 之一
 * @param {string[]} [entry.pages] 访问到的页面/接口
 * @param {string[]} [entry.actions] ACTIONS 子集，默认 ["read"]
 * @param {string} [entry.account] 登录身份，如 @chinaainews；未登录写 "anonymous"
 * @param {string} [entry.profile] Chrome profile 目录
 * @param {number} [entry.port] CDP 端口
 * @param {boolean} [entry.writes] 是否产生写操作（发草稿/改设置）
 * @param {"ok"|"error"|"partial"} [entry.result]
 * @param {string} [entry.note]
 * @param {string} [entry.actor]
 * @param {string} [entry.ts] 覆盖时间戳（补录用）
 */
export function appendAccess(entry, { path = LOG_PATH } = {}) {
  if (!entry || !entry.purpose) throw new Error("purpose is required");
  if (!PURPOSES.includes(entry.purpose)) {
    throw new Error(`unknown purpose: ${entry.purpose} (allowed: ${PURPOSES.join(", ")})`);
  }
  const record = {
    ts: entry.ts || nowIso(),
    actor: entry.actor || process.env.TIKTOK_ACCESS_ACTOR || "agent",
    purpose: entry.purpose,
    account: entry.account || "anonymous",
    profile: entry.profile || process.env.TIKTOK_CDP_PROFILE || "",
    port: entry.port ?? (Number(process.env.TIKTOK_CDP_PORT || 0) || null),
    pages: Array.isArray(entry.pages) ? entry.pages : entry.pages ? [entry.pages] : [],
    actions: Array.isArray(entry.actions)
      ? entry.actions
      : entry.actions
        ? [entry.actions]
        : ["read"],
    writes: Boolean(entry.writes),
    result: entry.result || "ok",
    note: entry.note || "",
  };
  ensureDir(path);
  appendFileSync(path, JSON.stringify(record) + "\n", "utf8");
  return record;
}

/**
 * 自动兜底：CDP proxy 打开任何 tiktok.com 页面时无条件记一行，避免"脚本忘了调 CLI"导致漏记。
 *
 * 只记事实、不阻断（阻断在 tiktok-profile-guard）。因为拿不到调用方的意图，
 * purpose 固定为 other，note 标明 auto；需要上下文时人工再补一条带 purpose 的记录。
 * 写盘失败不能让业务脚本挂掉：这里吞掉异常并返回 null。
 *
 * @param {string} url
 * @param {{note?: string, purpose?: string, path?: string}} [opts]
 * @returns {object|null}
 */
export function recordAutoAccess(url, opts = {}) {
  try {
    return appendAccess(
      {
        purpose: PURPOSES.includes(opts.purpose) ? opts.purpose : "other",
        pages: [url],
        actions: ["read"],
        writes: false,
        result: opts.result || "ok",
        note: opts.note || "auto: cdpNewTab",
        actor: process.env.TIKTOK_ACCESS_ACTOR || "cdp-client",
      },
      opts.path ? { path: opts.path } : undefined,
    );
  } catch {
    return null;
  }
}

export function readAccess({ last = 0 } = {}) {
  if (!existsSync(LOG_PATH)) return [];
  const rows = readFileSync(LOG_PATH, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l, i) => {
      try {
        return JSON.parse(l);
      } catch {
        return { ts: `line-${i + 1}`, purpose: "parse-error", note: l.slice(0, 80) };
      }
    });
  return last > 0 ? rows.slice(-last) : rows;
}

function cell(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/\|/g, "\\|")
    .replace(/\n/g, " ");
}

/** 渲染 Markdown 表（生成件，勿手改）。 */
export function renderMarkdown(rows = readAccess()) {
  const head = [
    "# TikTok 自动化访问台账（生成件）",
    "",
    "> 由 `node scripts/short-video/tiktok-access-log.mjs render` 生成，勿手改；数据源 `docs/tiktok/access-log.jsonl`。",
    "> 目的枚举：`studio-data` / `draft-upload` / `publish-verify` / `login` / `research` / `other`。",
    "",
    "| 时间 | 执行者 | 目的 | 身份 | 端口 | 写操作 | 结果 | 页面 | 备注 |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  const body = rows.map(
    (r) =>
      `| ${cell(r.ts)} | ${cell(r.actor)} | ${cell(r.purpose)} | ${cell(r.account)} | ${cell(r.port)} | ${r.writes ? "是" : "否"} | ${cell(r.result)} | ${(r.pages || []).map(cell).join("<br>")} | ${cell(r.note)} |`,
  );
  return [...head, ...body, ""].join("\n");
}

export function writeMarkdown(rows) {
  ensureDir(MD_PATH);
  writeFileSync(MD_PATH, renderMarkdown(rows), "utf8");
  return MD_PATH;
}
