/**
 * Trend source-degradation → Linear issue sync (2027-01-01; previously GitHub issues).
 *
 * background: the scheduled 2026-12-18 trend run surfaced degraded sources
 * only in the report text (WeChat2RSS attribution loss #1833, quarantined
 * sources), so an unrecovered regression stayed invisible until someone read
 * the run. This module turns two per-run signals into tracker issues:
 *
 *   - attribution-loss: one or more sources had >= ATTRIBUTION_LOSS_MIN_ARTICLES
 *     articles pass filterChinaAI before URL dedup, yet contribute 0 refs to
 *     the final sourceStats. This is the #1833 shape (URL canonicalization
 *     collapsing every WeChat article to one key). All affected sources share
 *     one umbrella issue so a broad collapse files one ticket, not one per feed.
 *   - quarantined: a source is quarantined in output/source-health.json
 *     (>= QUARANTINE_THRESHOLD consecutive zero-result runs). One issue per
 *     source. `pool:*` ledger rows are excluded — pool engines belong to
 *     pool-canary.
 *
 * Each finding is keyed (`attribution-loss` or `quarantined:<source>`). First
 * sighting searches for an existing open `[trend] ...` Linear issue and
 * comments there; otherwise it creates one in team `ICA` (Bug + needs-triage).
 * State persisted in output/trend-issue-sync.json keeps later runs silent while
 * the finding persists (a human closing the issue is respected, not fought).
 * When a tracked finding stops and recovery evidence is supplied, one recovery
 * comment is posted on a still-open issue.
 *
 * Fail-open everywhere: a missing or failing Linear MCP auth/network must never
 * abort trend discovery. The caller wraps the whole sync in try/catch as well.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createLinearIssueClient } from "./linear-issue-client.mjs";

/** Minimum China-AI-filtered articles for a source to count as attribution-lost. */
export const ATTRIBUTION_LOSS_MIN_ARTICLES = 3;

const STATE_VERSION = 1;

/** Same fixed opener every issue body carries (`issue-tracker.md` §Body notice). */
const WRITE_ONCE_NOTICE =
  "> **正文是创建时的规格（write-once，永不改写）。** 当前状态、跨 session 证据与交付记录都在评论里——读票必须带评论（Linear issue + comments），只读正文会把已决策的问题重新问一遍。";

/**
 * Pure detection over one trend run's per-source funnel.
 *
 * @param {object} args
 * @param {Record<string, {collected?: number, chinaPass?: number}>} [args.perSource]
 *   per-source funnel from this run: `collected` = articles after archive +
 *   recency filter; `chinaPass` = articles passing filterChinaAI before URL dedup.
 * @param {Record<string, number>} [args.urlKeptBySource]
 *   articles left per source after `dedupByUrl`.
 * @param {Record<string, number>} [args.sourceStats]
 *   final `trending-topics.json` sourceStats (post-filter, post-dedup refs).
 * @param {{sources?: Record<string, object>}|null} [args.healthLog]
 *   persisted source-health ledger after this run.
 * @param {Array<{source: string, attempts?: Array<{layer: string, reason?: string}>}>} [args.zeroResultSources]
 *   this run's zero-result chains (for evidence in quarantine tickets).
 * @param {string} [args.scrapedAt]
 * @returns {Array<object>} findings: `{ key, kind, source?, sources?, title, summary, details, body }`
 */
export function detectTrendSourceIssues({
  perSource = {},
  urlKeptBySource = {},
  sourceStats = {},
  healthLog = null,
  zeroResultSources = [],
  scrapedAt = new Date().toISOString(),
} = {}) {
  const findings = [];
  const date = String(scrapedAt).slice(0, 10);
  const zeroBySource = new Map((zeroResultSources ?? []).map((z) => [z.source, z]));

  // ── Attribution loss (umbrella finding) ──
  const lost = [];
  for (const [source, stats] of Object.entries(perSource ?? {})) {
    const chinaPass = stats?.chinaPass ?? 0;
    const finalRefs = sourceStats?.[source] ?? 0;
    if (chinaPass < ATTRIBUTION_LOSS_MIN_ARTICLES || finalRefs > 0) continue;
    const collected = stats?.collected ?? 0;
    const urlKept = urlKeptBySource?.[source] ?? 0;
    const hint =
      urlKept === 0 ? "URL 去重全部折叠或判重丢弃" : "URL 去重后仍保留，但未进入 sourceStats";
    lost.push({ source, collected, chinaPass, urlKept, finalRefs, hint });
  }
  if (lost.length > 0) {
    const names = lost.map((l) => l.source);
    const details = lost.map(
      (l) =>
        `${l.source}：collected ${l.collected} → 通过 China 过滤 ${l.chinaPass} → URL 去重后保留 ${l.urlKept} → 最终 sourceStats ${l.finalRefs}（${l.hint}）`,
    );
    findings.push({
      key: "attribution-loss",
      kind: "attribution-loss",
      sources: names,
      title: `[trend] 源归因丢失：${lost.length} 个源通过 China 过滤但最终 0 条 ref / sourceStats`,
      summary: `${date} trend：${lost.length} 个源（${names.join(", ")}）通过 China 过滤但最终 0 条 ref / sourceStats`,
      details,
      body: [
        WRITE_ONCE_NOTICE,
        "",
        `${date} 的 \`search-sources.mjs --trend\` 自动检查发现：以下源的 ${ATTRIBUTION_LOSS_MIN_ARTICLES}+ 篇文章在 URL 去重前通过 \`filterChinaAI\`，但最终 \`trending-topics.json\` 的 \`sourceStats\` 没有它们（0 条 ref）——来源归因在 URL 去重或 topic 去重阶段丢失：`,
        "",
        ...details.map((line) => `- ${line}`),
        "",
        "这类症状（#1833）通常来自 `lib/trends-utils.mjs` 的 canonical URL 去重把所有文章折叠成同一键；修复时先用真实 feed 复现该源 `dedupByUrl` 前后的条数。",
        "",
        "由 `lib/source-issue-sync.mjs` 在 trend 运行后自动建票；同一问题持续存在时只跟踪不重复评论，不再命中后会在本票补一条恢复评论。",
      ].join("\n"),
    });
  }

  // ── Quarantined sources (one finding each) ──
  for (const [source, record] of Object.entries(healthLog?.sources ?? {})) {
    if (!record?.quarantined) continue;
    if (source.startsWith("pool:")) continue; // pool engines have pool-canary
    const reason = record.quarantineReason ?? record.lastZeroReason ?? "zero-results";
    const streak = record.consecutiveZeroRuns ?? 0;
    const quarantinedAt =
      typeof record.quarantinedAt === "number" && Number.isFinite(record.quarantinedAt)
        ? new Date(record.quarantinedAt).toISOString()
        : null;
    const chain = (zeroBySource.get(source)?.attempts ?? [])
      .filter((a) => a?.layer && a.layer !== "skip")
      .map((a) => `${a.layer}${a.reason ? `:${a.reason}` : ""}`)
      .join(" → ");
    const details = [
      `consecutiveZeroRuns: ${streak}`,
      `quarantineReason: \`${reason}\``,
      ...(quarantinedAt ? [`quarantinedAt: ${quarantinedAt}`] : []),
      ...(chain ? [`本轮层链：\`${chain}\``] : []),
    ];
    findings.push({
      key: `quarantined:${source}`,
      kind: "quarantined",
      source,
      title: `[trend] ${source} 连续 ${streak} 轮零结果，已隔离：${reason}`,
      summary: `${date} trend：${source} 处于隔离（连续 ${streak} 轮零结果，reason=${reason}）`,
      details,
      body: [
        WRITE_ONCE_NOTICE,
        "",
        `${date} 的 \`search-sources.mjs --trend\` 运行后，**${source}** 在 \`source-health.json\` 中处于隔离状态（\`quarantined: true\`），后续轮次会跳过该源直到 7 天复检或人工清除：`,
        "",
        ...details.map((line) => `- ${line}`),
        "",
        "由 `lib/source-issue-sync.mjs` 在 trend 运行后自动建票；同一源持续隔离时只跟踪不重复评论，恢复后会在本票补一条恢复评论，人工复核确认后关闭本票。",
      ].join("\n"),
    });
  }

  return findings;
}

/**
 * Recovery evidence for a tracked finding that disappeared from this run's
 * findings.
 *
 * - attribution-loss: every source named when the issue was filed contributes
 *   refs again this run.
 * - quarantined: the health record is no longer quarantined. When the source
 *   was attempted this run it must also have collected articles (count > 0);
 *   a source outside this run's universe (paid-filtered or retired from the
 *   registry) can never supply collected > 0, so a cleared/removed quarantine
 *   record is the only possible recovery evidence there.
 *
 * @param {{kind?: string, source?: string, sources?: string[]}} entry - tracked state entry
 * @param {object} [ctx]
 * @param {Record<string, number>} [ctx.sourceStats]
 * @param {{sources?: Record<string, object>}|null} [ctx.healthLog]
 * @param {Record<string, number>} [ctx.collectedBySource]
 * @returns {boolean}
 */
export function isTrendSourceFindingResolved(
  entry,
  { sourceStats = {}, healthLog = null, collectedBySource = {} } = {},
) {
  if (entry?.kind === "attribution-loss") {
    const sources = entry.sources ?? [];
    return sources.length > 0 && sources.every((s) => (sourceStats[s] ?? 0) > 0);
  }
  if (entry?.kind === "quarantined") {
    const record = healthLog?.sources?.[entry.source];
    if (record?.quarantined) return false;
    if (!(entry.source in (collectedBySource ?? {}))) return true;
    return (collectedBySource[entry.source] ?? 0) > 0;
  }
  return false;
}

function loadState(statePath) {
  try {
    if (!statePath || !existsSync(statePath)) return { version: STATE_VERSION, active: {} };
    const parsed = JSON.parse(readFileSync(statePath, "utf8"));
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.active !== "object" ||
      parsed.active === null
    ) {
      return { version: STATE_VERSION, active: {} };
    }
    return { version: STATE_VERSION, active: parsed.active };
  } catch {
    return { version: STATE_VERSION, active: {} };
  }
}

function saveState(statePath, state) {
  if (!statePath) return;
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n", "utf8");
}

/** Search token used to dedupe a finding against existing Linear issues. */
function searchToken(findingOrEntry) {
  return findingOrEntry.kind === "attribution-loss" ? "源归因丢失" : findingOrEntry.source;
}

function entryWithIssue(entry, issue) {
  return {
    ...entry,
    ...(issue.identifier ? { issue: issue.identifier } : {}),
    ...(issue.id ? { issueId: issue.id } : {}),
    ...(issue.url ? { issueUrl: issue.url } : {}),
  };
}

function findingComment(finding, date) {
  return [
    "<!-- trend-issue-sync -->",
    `本轮 trend 自动检查（${date}）再次命中 **${finding.kind}**：${finding.summary}`,
    "",
    ...((finding.details ?? []).length > 0 ? finding.details.map((line) => `- ${line}`) : []),
    "",
    "同一问题后续轮次只跟踪不重复评论；修复并验证后请关闭本票。",
  ].join("\n");
}

function recoveryComment(entry, date) {
  return [
    "<!-- trend-issue-sync -->",
    `本轮 trend 自动检查（${date}）显示 **${entry.source ?? entry.sources?.join(", ") ?? entry.key}** 已不再触发 \`${entry.kind}\`，可以复核后关闭本票。`,
  ].join("\n");
}

/**
 * Sync findings to Linear issues, reusing an existing open issue when one
 * matches and persisting what was filed so later runs stay quiet.
 *
 * @param {object} args
 * @param {Array<object>} args.findings - from detectTrendSourceIssues
 * @param {string} args.statePath - output/trend-issue-sync.json
 * @param {object} [args.client] - injected Linear issue client (tests)
 * @param {number} [args.now]
 * @param {(entry: object) => boolean} [args.isResolved] - recovery evidence for
 *   a tracked finding that disappeared from this run's findings
 * @param {Function} [args.log]
 * @param {Function} [args.warn]
 * @returns {Promise<{created: Array, commented: Array, recovered: Array, failed: Array}>}
 */
export async function syncTrendSourceIssues({
  findings = [],
  statePath,
  client = null,
  now = Date.now(),
  isResolved = () => false,
  log = console.log,
  warn = console.warn,
} = {}) {
  const nowIso = new Date(now).toISOString();
  const date = nowIso.slice(0, 10);
  const prev = loadState(statePath);
  const active = { ...prev.active };
  const summary = { created: [], commented: [], recovered: [], failed: [] };
  let touched = false;
  let linearClient = client;
  const getClient = () => {
    if (!linearClient) linearClient = createLinearIssueClient();
    return linearClient;
  };

  for (const finding of findings ?? []) {
    const entry = active[finding.key];
    if (entry) {
      // Already tracked: refresh evidence only; never re-comment while the
      // finding persists (and never re-file after a human closed the issue).
      let updated = {
        ...entry,
        ...(finding.sources ? { sources: finding.sources } : {}),
        lastSeenAt: nowIso,
      };
      if (!entry.issueId && !entry.legacyLookupMissedAt) {
        // Migrate legacy GitHub-era entries to their migrated Linear issue on
        // next sighting. A lookup failure is reported and retried next run; an
        // empty result is remembered so we do not search forever.
        try {
          const existing = await getClient().findOpenIssue(searchToken(finding));
          if (existing?.id && existing?.identifier) {
            updated = entryWithIssue(updated, existing);
          } else {
            updated = { ...updated, legacyLookupMissedAt: nowIso };
          }
        } catch (error) {
          summary.failed.push({ key: finding.key, error: error.message });
          warn(
            `⚠️  trend issue sync legacy issue lookup failed for ${finding.key}: ${error.message}`,
          );
        }
      }
      active[finding.key] = updated;
      touched = true;
      continue;
    }
    try {
      const existing = await getClient().findOpenIssue(searchToken(finding));
      if (existing) {
        if (!existing.id || !existing.identifier) {
          throw new Error("existing Linear issue has no id/identifier");
        }
        await getClient().postComment(existing.id, findingComment(finding, date));
        active[finding.key] = entryWithIssue(
          {
            kind: finding.kind,
            ...(finding.source ? { source: finding.source } : {}),
            ...(finding.sources ? { sources: finding.sources } : {}),
            firstSeenAt: nowIso,
            lastSeenAt: nowIso,
          },
          existing,
        );
        summary.commented.push({ key: finding.key, issue: existing.identifier });
        log(
          `🎫 trend issue sync: commented on existing Linear issue ${existing.identifier} for ${finding.kind}`,
        );
      } else {
        const created = await getClient().createIssue({
          title: finding.title,
          description: finding.body,
        });
        active[finding.key] = entryWithIssue(
          {
            kind: finding.kind,
            ...(finding.source ? { source: finding.source } : {}),
            ...(finding.sources ? { sources: finding.sources } : {}),
            firstSeenAt: nowIso,
            lastSeenAt: nowIso,
          },
          created,
        );
        summary.created.push({
          key: finding.key,
          issue: created.identifier,
          url: created.url ?? null,
        });
        log(
          `🎫 trend issue sync: created Linear issue ${created.identifier}${created.url ? ` (${created.url})` : ""} for ${finding.kind}`,
        );
      }
      touched = true;
    } catch (error) {
      summary.failed.push({ key: finding.key, error: error.message });
      warn(`⚠️  trend issue sync failed for ${finding.key}: ${error.message}`);
    }
  }

  // Recovery pass: tracked findings that are no longer present.
  const currentKeys = new Set((findings ?? []).map((f) => f.key));
  for (const [key, entry] of Object.entries(prev.active ?? {})) {
    if (currentKeys.has(key)) continue;
    let resolved = false;
    try {
      resolved = Boolean(isResolved(entry));
    } catch {
      resolved = false;
    }
    if (!resolved) continue; // keep tracking; no evidence the issue went away
    try {
      let target = entry;
      if (!entry.issueId) {
        if (entry.legacyLookupMissedAt) {
          warn(
            `⚠️  trend issue sync recovery skipped for ${key}: legacy GitHub issue has no mapped Linear issue (kept for manual review)`,
          );
          continue;
        }
        // Legacy GitHub-era entry: resolve its Linear migration by title.
        const existing = await getClient().findOpenIssue(searchToken(entry));
        if (existing?.id && existing?.identifier) {
          target = entryWithIssue(entry, existing);
        } else {
          // Keep the state entry instead of clearing it silently: a reworded
          // title must not drop the promised recovery comment without a trace.
          active[key] = { ...entry, legacyLookupMissedAt: nowIso };
          touched = true;
          warn(
            `⚠️  trend issue sync recovery skipped for ${key}: no open Linear issue matched (kept for manual review)`,
          );
          continue;
        }
      }
      if (await getClient().isIssueOpen(target.issueId)) {
        await getClient().postComment(target.issueId, recoveryComment(target, date));
        summary.recovered.push({ key, issue: target.issue ?? target.issueId });
        log(
          `🎫 trend issue sync: recovery comment on Linear issue ${target.issue ?? target.issueId} (${entry.kind})`,
        );
      }
      delete active[key];
      touched = true;
    } catch (error) {
      summary.failed.push({ key, error: error.message });
      warn(`⚠️  trend issue sync recovery failed for ${key}: ${error.message}`);
    }
  }

  if (touched || (statePath && !existsSync(statePath))) {
    try {
      saveState(statePath, { version: STATE_VERSION, updatedAt: nowIso, active });
    } catch (error) {
      warn(`⚠️  trend issue sync state write failed: ${error.message}`);
    }
  }
  return summary;
}
