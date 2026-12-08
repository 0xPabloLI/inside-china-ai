/**
 * tiktok-url — TikTok 主机判定（单一实现）。
 *
 * 为什么单独成文件：判定逻辑原先在 video-downloaders（isTiktokUrl）与新访问台账
 * （isTikTokUrl）各有一份；后者不能直接复用前者，因为 video-downloaders 依赖
 * cdp-client，反向引用会成环。抽到无依赖的小模块，两边共用。
 */

const TIKTOK_HOSTS = ["tiktok.com", "m.tiktok.com", "vt.tiktok.com"];

/**
 * @param {string} url
 * @returns {boolean}
 */
export function isTikTokUrl(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return TIKTOK_HOSTS.some((h) => host === h || host.endsWith("." + h));
  } catch {
    return false;
  }
}
