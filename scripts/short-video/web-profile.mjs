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
 */

import { spawn } from "child_process";
import { existsSync, mkdirSync } from "fs";
import { WEB_PORT, WEB_PROFILE_DIR, launchWebProfileCommand } from "./lib/tiktok-profile-guard.mjs";

const args = process.argv.slice(2);

if (args.includes("--print-cmd")) {
  console.log(launchWebProfileCommand());
  process.exit(0);
}

async function probe() {
  try {
    const r = await fetch(`http://127.0.0.1:${WEB_PORT}/json/version`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

const alive = await probe();

if (alive) {
  console.log(`✅ web profile 正在运行：${alive.Browser}`);
  console.log(`   port:    ${WEB_PORT}`);
  console.log(`   profile: ${WEB_PROFILE_DIR}`);
  process.exit(0);
}

if (!args.includes("--start")) {
  console.log(
    `⚠️  端口 ${WEB_PORT} 空闲；profile 目录${existsSync(WEB_PROFILE_DIR) ? "已存在" : "不存在"}`,
  );
  console.log(`   启动：node scripts/short-video/web-profile.mjs --start`);
  console.log(`   命令：${launchWebProfileCommand()}`);
  process.exit(1);
}

mkdirSync(WEB_PROFILE_DIR, { recursive: true });
const [bin, ...argv] = launchWebProfileCommand()
  .match(/(?:[^\s"]+|"[^"]*")+/g)
  .map((s) => s.replace(/^"|"$/g, ""));
const child = spawn(bin, argv, { detached: true, stdio: "ignore" });
child.unref();

for (let i = 0; i < 20; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const v = await probe();
  if (v) {
    console.log(`✅ 已启动：${v.Browser}`);
    console.log(`   port:    ${WEB_PORT}`);
    console.log(`   profile: ${WEB_PROFILE_DIR}`);
    process.exit(0);
  }
}

console.error(`❌ 启动后 ${WEB_PORT} 仍无响应，请手动检查`);
process.exit(1);
