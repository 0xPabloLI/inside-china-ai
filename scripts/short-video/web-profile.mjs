#!/usr/bin/env node
/**
 * web-profile — 通用浏览 profile 的启动/检查 CLI。
 *
 * 分工：
 *   ~/chrome-tiktok-profile (9229)  只做 TikTok 创作中心（查数据、写草稿）
 *   ~/chrome-web-profile    (9232)  通用浏览：竞品、趋势、标签、公开视频页、其他站点
 *
 * 用法：
 *   node scripts/short-video/web-profile.mjs --print-cmd   # 打印启动命令
 *   node scripts/short-video/web-profile.mjs               # 只检查端口/目录状态
 *   node scripts/short-video/web-profile.mjs --start       # 端口空闲时启动
 *
 * 启动/探测/正确性判断都复用 cdp-profile-guard 的 ensureAutomationProfile()：
 * 这里不再自己拼命令、也不再用正则拆参数（旧实现会把引号带进 --user-data-dir）。
 */

import { ensureAutomationProfile, formatVerdict, launchCommand } from "./lib/cdp-profile-guard.mjs";
import { WEB_PORT, WEB_PROFILE_DIR } from "./lib/tiktok-profile-guard.mjs";

const args = process.argv.slice(2);
const printCmd = launchCommand({ profileDir: WEB_PROFILE_DIR, port: WEB_PORT });

if (args.includes("--print-cmd")) {
  console.log(printCmd);
  process.exit(0);
}

const verdict = await ensureAutomationProfile({
  start: args.includes("--start"),
  port: WEB_PORT,
  expectedDir: WEB_PROFILE_DIR,
});

console.log(formatVerdict(verdict));

if (verdict.status === "ok") {
  console.log(`   port:    ${WEB_PORT}`);
  console.log(`   profile: ${WEB_PROFILE_DIR}`);
  process.exit(0);
}

if (verdict.status === "no-chrome" && !args.includes("--start")) {
  console.log(`   启动：node scripts/short-video/web-profile.mjs --start`);
}

process.exit(1);
