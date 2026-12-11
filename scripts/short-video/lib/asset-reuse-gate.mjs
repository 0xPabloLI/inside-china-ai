/**
 * Manual asset-reuse gate (#…): the asset-sourcer cap only sees auto-sourced
 * candidates. A hand-written pack can copy a clip from a sibling package and
 * bypass that cap entirely, which is how a December 10 Nvidia story ended up
 * using December 3 hearing footage. This gate closes the manual path.
 *
 * Rule:
 *   - a referenced package asset whose bytes match another pack's asset is a
 *     cross-content reuse;
 *   - generic footage must be re-searched first and declared in
 *     `meta.assetReuse[sceneId]` with a reason, at least one search, and
 *     `fallback: true`;
 *   - a clip from the same event may declare `sameEvent: true` instead;
 *   - packs created before 2026-12-11 warn rather than fail, so old packs can
 *     still be re-rendered without a retroactive red gate.
 *
 * @module asset-reuse-gate
 */

import { existsSync } from "fs";
import { resolve, sep } from "path";
import { buildUsedAssetIndex, hashFile } from "./used-asset-index.mjs";

/** First pack creation date that must pass the hard gate. */
export const ASSET_REUSE_GATE_START = "2026-12-11";

/** A reuse inside this window is "recent" and is called out in the finding. */
export const RECENT_REUSE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function gateEnforced(meta) {
  if (meta?.assetReusePolicy?.enforce === true) return true;
  const createdAt = meta?.createdAt;
  return typeof createdAt === "string" && createdAt.slice(0, 10) >= ASSET_REUSE_GATE_START;
}

function daysApart(a, b) {
  const left = Date.parse(`${a}T00:00:00Z`);
  const right = Date.parse(`${b}T00:00:00Z`);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
  return Math.abs(right - left) / DAY_MS;
}

function recentOwner(owner, currentCreatedAt) {
  const days = daysApart(owner.createdAt, currentCreatedAt);
  // Unknown dates are treated as recent: the safe default is to ask for the
  // fallback evidence rather than silently letting an old clip through.
  return days === null || days <= RECENT_REUSE_DAYS;
}

function ownerLabel(owners) {
  const names = owners.slice(0, 3).map((owner) => `${owner.slug}/${owner.file}`);
  return owners.length > 3 ? `${names.join(", ")} +${owners.length - 3} more` : names.join(", ");
}

function declarationFor(meta, sceneId) {
  const declarations = meta?.assetReuse;
  if (!declarations || typeof declarations !== "object" || Array.isArray(declarations)) {
    return null;
  }
  return declarations[sceneId] ?? declarations[String(sceneId)] ?? null;
}

function declarationIssue(declaration) {
  if (declaration == null) {
    return "meta.assetReuse[scene] is missing";
  }
  if (typeof declaration !== "object" || Array.isArray(declaration)) {
    return "meta.assetReuse[scene] must be an object";
  }
  if (!nonEmptyString(declaration.reason)) {
    return "meta.assetReuse[scene].reason must explain why fresh footage was not usable";
  }
  if (declaration.sameEvent === true) return null;

  const searched = Array.isArray(declaration.searched)
    ? declaration.searched.filter(nonEmptyString)
    : [];
  if (searched.length === 0) {
    return "meta.assetReuse[scene].searched must list at least one fresh-generic search";
  }
  if (declaration.fallback !== true) {
    return "meta.assetReuse[scene].fallback must be true — reuse is the last resort after fresh search";
  }
  return null;
}

/**
 * Check only the media files a pack actually references, not every file copied
 * into its assets directory. A copied-but-unused file is not a published reuse.
 *
 * @param {Array<Record<string, any>>} scenes
 * @param {Object} opts
 * @param {string} opts.contentRoot - content/ directory
 * @param {string} opts.contentDirAbs - current content/<slug>/ directory
 * @param {string} opts.slug - current slug (excluded from the index)
 * @param {Record<string, any>} [opts.meta]
 * @returns {Array<{level: string, category: string, check: string, detail?: string, fix?: string}>}
 */
export function checkCrossContentAssetReuse(scenes, opts = {}) {
  const { contentRoot, contentDirAbs, slug, meta } = opts;
  if (!contentRoot || !contentDirAbs || !existsSync(contentDirAbs)) return [];

  const currentDir = resolve(contentDirAbs);
  const index = buildUsedAssetIndex({ contentRoot: resolve(contentRoot), currentSlug: slug });
  const enforced = gateEnforced(meta);
  const level = enforced ? "fail" : "warn";
  const findings = [];
  let checked = 0;

  for (const scene of scenes ?? []) {
    const relativePath = scene?.media?.path;
    if (!nonEmptyString(relativePath) || /^(https?:)?\/\//.test(relativePath)) continue;

    const absolutePath = resolve(currentDir, relativePath);
    if (absolutePath !== currentDir && !absolutePath.startsWith(`${currentDir}${sep}`)) {
      continue;
    }
    if (!existsSync(absolutePath)) continue;

    let hash;
    try {
      hash = hashFile(absolutePath);
    } catch {
      continue;
    }
    checked += 1;

    const owners = index.owners.get(hash);
    if (!owners || owners.length === 0) continue;

    const currentCreatedAt = meta?.createdAt;
    const ownersAreRecent = owners.some((owner) => recentOwner(owner, currentCreatedAt));
    const source = ownerLabel(owners);
    const recentNote = ownersAreRecent
      ? `; first used ${owners.find((owner) => owner.createdAt)?.createdAt ?? "recently"} (within ${RECENT_REUSE_DAYS} days)`
      : "";
    const declaration = declarationFor(meta, scene.id);
    const issue = declarationIssue(declaration);

    if (issue) {
      findings.push({
        level,
        category: "Asset reuse",
        check: `Asset reuse: Scene ${scene.id} reuses ${relativePath}`,
        detail: `${relativePath} is byte-identical to ${source}${recentNote}. ${issue}.`,
        fix:
          `Search fresh generic footage first. If none clears the relevance gate, declare ` +
          `meta.assetReuse[${scene.id}] = { reason: "...", searched: ["query 1", "query 2"], fallback: true }. ` +
          `Use sameEvent: true only when the clip is from the same event, and label it in-frame.`,
      });
      continue;
    }

    const mode = declaration.sameEvent === true ? "same event" : "generic fallback";
    const searches = Array.isArray(declaration.searched)
      ? declaration.searched.filter(nonEmptyString).length
      : 0;
    findings.push({
      level: "pass",
      category: "Asset reuse",
      check: `Asset reuse: Scene ${scene.id} reuse declared`,
      detail: `${relativePath} reused from ${source} — ${mode}${searches ? `, ${searches} search(es) recorded` : ""}${recentNote}`,
    });
  }

  if (checked === 0) return [];
  if (findings.length === 0) {
    return [
      {
        level: "pass",
        category: "Asset reuse",
        check: "Asset reuse: no cross-content reuse",
        detail: `${checked} referenced media file(s) are unique to this pack`,
      },
    ];
  }
  return findings;
}
