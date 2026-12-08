/**
 * tiktok-profile-guard — 把"TikTok 创作中心 profile 只用来查数据/写草稿"变成可执行判断。
 *
 * 分工（2026-12-08 起）：
 *   ~/chrome-tiktok-profile (9229)  仅 TikTok 创作中心：作品数据、草稿箱、上传页、登录态
 *   ~/chrome-web-profile    (9232)  通用浏览：竞品、趋势、标签、公开视频页、其他站点
 *
 * 为什么存在：用错 profile 不会报错，只会让账号的登录态出现在不必要的浏览行为里，
 * 风险不可见、事后不可追溯。和访问台账配合：台账记事实，本文件做边界。
 */

import { homedir } from "os";
import { resolve } from "path";

export const TIKTOK_PROFILE_DIR = resolve(homedir(), "chrome-tiktok-profile");
export const TIKTOK_PORT = 9229;
export const WEB_PROFILE_DIR = resolve(homedir(), "chrome-web-profile");
export const WEB_PORT = 9232;

/** TikTok 创作中心 profile 允许访问的 URL 前缀（正则）。 */
const ALLOWED_ON_TIKTOK_PROFILE = [
  /^https:\/\/www\.tiktok\.com\/tiktokstudio(\/|$|\?)/, // 创作中心页面（含上传/草稿/数据）
  /^https:\/\/www\.tiktok\.com\/tiktok\/creator\//, // 作品列表、草稿列表接口
  /^https:\/\/www\.tiktok\.com\/tiktok_creator\//, // 编辑器工具接口
  /^https:\/\/www\.tiktok\.com\/api\//, // 页面内部接口（AB、上下文、上传）
  /^https:\/\/www\.tiktok\.com\/node-webapp\//, // 应用上下文
  /^https:\/\/www\.tiktok\.com\/login(\/|$|\?)/, // 登录（人工接管）
  /^https:\/\/www\.tiktok\.com\/logout(\/|$|\?)/, // 退出
];

/**
 * 任何 tiktok.com 子域都算"访问了 TikTok"，用于访问台账的自动兜底。
 * @param {string} url
 * @returns {boolean}
 */
export function isTikTokUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "tiktok.com" || host.endsWith(".tiktok.com");
  } catch {
    return false;
  }
}

/**
 * @param {string} url
 * @returns {{allowed: boolean, reason: string}}
 */
export function checkTikTokProfileUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { allowed: false, reason: `not a valid URL: ${url}` };
  }
  if (parsed.hostname === "tiktok.com") {
    parsed.hostname = "www.tiktok.com";
  }
  const normalized = parsed.toString();
  for (const re of ALLOWED_ON_TIKTOK_PROFILE) {
    if (re.test(normalized)) return { allowed: true, reason: "创作中心/草稿/登录相关页面" };
  }
  return {
    allowed: false,
    reason:
      "该 URL 属于公开内容浏览，请改用通用 profile ~/chrome-web-profile (9232)；" +
      "TikTok profile 只做创作中心数据与草稿",
  };
}

export function assertTikTokProfileUrl(url) {
  const v = checkTikTokProfileUrl(url);
  if (!v.allowed) throw new Error(`[tiktok-profile-guard] ${v.reason} — blocked: ${url}`);
  return true;
}

export function launchWebProfileCommand() {
  return [
    `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`,
    `--user-data-dir="${WEB_PROFILE_DIR}"`,
    `--remote-debugging-port=${WEB_PORT}`,
    `--no-first-run`,
    `--no-default-browser-check`,
    `about:blank`,
  ].join(" ");
}
