/**
 * Source health tracking (#200).
 *
 * A CDP selector rotting into silent zero-results used to be
 * indistinguishable from "no news today": collectFromSource only surfaced
 * thrown failures, so a dead source never entered failedSources. This module
 * derives per-run zero-result sources from layer trajectories and maintains
 * the cross-run consecutive-zero-run streak in output/source-health.json so
 * selectors that have been silently dead for N runs surface for manual review.
 *
 * #269 Phase 1 extends this into a skip loop: a pre-flight URL probe verdict
 * judge (judgeUrlProbe), a keyword-relevance guard for false-positive result
 * sets (judgeRelevance), and a quarantined state — sources with
 * QUARANTINE_THRESHOLD consecutive invalid/zero runs are skipped by later runs
 * until a manual clear or a passing probe recheck after QUARANTINE_RECHECK_DAYS.
 *
 * Fail-open everywhere: health tracking must never break a discovery run.
 */

/** Consecutive zero-result runs before a source is flagged for review. */
export const REVIEW_THRESHOLD = 3;

/**
 * #269 Phase 1: consecutive invalid/zero runs before a source is quarantined
 * (skipped entirely by later runs until manual clear or probe recheck).
 * Aligned with REVIEW_THRESHOLD so a source flagged for review is also skipped.
 */
export const QUARANTINE_THRESHOLD = 3;

/**
 * #269 Phase 1: a quarantined source becomes eligible for one probe recheck
 * per run after this many days. Tunable: shorter = faster recovery detection,
 * longer = fewer wasted probes on long-dead sources.
 */
export const QUARANTINE_RECHECK_DAYS = 7;

/**
 * #322: how many zero-run events each source keeps in `recentZeros`.
 *
 * The ledger only kept counters and the last timestamps, so "how often does a
 * login-gated source legitimately return zero" could not be answered after the
 * fact — the evidence had to be reconstructed from nothing. This bounded ring
 * buffer records every zero event (timestamp + reason) so the rate and its
 * inter-arrival spacing become measurable without growing the file. Ten entries
 * covers weeks at the observed zero frequency (4 events in 67 days).
 */
export const ZERO_HISTORY_LIMIT = 10;

/**
 * #269 Phase 1: a keyword-less result set of at least this many articles with
 * 0 keyword hits is a false positive (e.g. a dead search URL redirected CDP to
 * the homepage and articleScript's link-grab fallback scraped every link).
 * Tunable: lower = more aggressive invalidation, higher = more junk tolerated.
 * Small result sets are never invalidated — a genuine 3-article page that
 * happens not to repeat the keyword must survive.
 */
export const RELEVANCE_MIN_RESULTS = 10;

/** Homepage paths a search URL must never quietly become. */
const HOMEPAGE_PATHS = new Set(["", "/", "/index.html", "/index.htm", "/home", "/home.html"]);

/**
 * Normalize a URL for comparison: strip the leading "www." from the host and
 * trailing slashes from the path, so www↔apex and trailing-slash redirects
 * don't read as "off search".
 * @returns {{host: string, path: string, isHomepage: boolean}|null}
 */
function normalizeUrlParts(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, "") || "/";
    return {
      host: u.hostname.replace(/^www\./, ""),
      path,
      isHomepage: HOMEPAGE_PATHS.has(path),
    };
  } catch {
    return null;
  }
}

/**
 * #269 Phase 1: judge a pre-flight probe of a source's search URL.
 *
 * Called with the raw probe outcome; pure and fail-open — without a real HTTP
 * response (network error, timeout, malformed URLs) the source stays alive and
 * the normal CDP layer runs.
 *
 * @param {object} probe
 * @param {string} probe.searchUrl - the registered search URL that was probed
 * @param {string|null} probe.finalUrl - post-redirect URL (null on network error)
 * @param {number|null} probe.httpStatus - HTTP status (null on network error)
 * @param {string} [probe.error] - network error message, if any
 * @returns {{dead: boolean, reason: "http-status"|"redirected-home"|"redirected-off-search"|null, detail: string}}
 */
export function judgeUrlProbe({ searchUrl, finalUrl, httpStatus, error } = {}) {
  if (httpStatus == null) {
    return { dead: false, reason: null, detail: error || "no http response" };
  }
  if (httpStatus >= 400) {
    return { dead: true, reason: "http-status", detail: `HTTP ${httpStatus}` };
  }
  const search = normalizeUrlParts(searchUrl);
  const final = normalizeUrlParts(finalUrl);
  if (!search || !final) {
    return { dead: false, reason: null, detail: "unparseable url" };
  }
  // Search path redirected to the site homepage / domain root — the classic
  // ithome failure form (#269): the search route is gone and the homepage
  // answers instead of erroring.
  if (!search.isHomepage && final.isHomepage) {
    return { dead: true, reason: "redirected-home", detail: `${search.path} → ${final.path}` };
  }
  // Redirected to a different site entirely (beyond www-normalization) with a
  // different path — the search endpoint is no longer where it was registered.
  if (search.host !== final.host && search.path !== final.path) {
    return {
      dead: true,
      reason: "redirected-off-search",
      detail: `${search.host}${search.path} → ${final.host}${final.path}`,
    };
  }
  return { dead: false, reason: null, detail: `HTTP ${httpStatus} ${final.host}${final.path}` };
}

/**
 * #285/#888: can an unauthenticated URL probe speak for this source at all?
 *
 * Two classes of source answer "no", for the same reason — the probe has no
 * browser session, so it can only report "no session", never "no source":
 *
 * 1. **Login-walled** (`needsAuth: true`, #285): the search page answers a bare
 *    probe fetch with 403/404 even though the cookie-carrying CDP layer renders
 *    it fine. Live evidence (#317): `s.weibo.com/weibo?q=` probed 404 while CDP
 *    with the Chrome cookie jar extracted 19/19 real posts.
 * 2. **Geo/cookie-redirected** (`probeAuthoritative: false`, #888): the site
 *    bounces a session-less fetch to another region's homepage. Live evidence
 *    (2026-10-23, #344 audit): `www.bing.com/news/search` → `https://cn.bing.com/`
 *    with HTTP 200, judged `redirected-home` — while CDP opened the search page
 *    and yielded 6–12 real articles. The source declares the opt-out itself
 *    because the browser path is authoritative and the bare probe is not.
 *
 * Evidence is not status-specific: the probe answers a login wall with 403,
 * 404 or anything else depending on the site, so this is a blanket skip for
 * probe-unauthoritative sources, not a relaxation of the 403 branch (Open
 * Question 3 of the issue). None of those answers carry information about the
 * cookie-carrying path, including a 200.
 *
 * Unknown sources stay probeable (fail-open): widening this predicate into a
 * blanket opt-out would hide the real dead-source cases this exists to catch.
 *
 * Rule (#199 2.6): capabilities.articles wins; the top-level `?? source.x`
 * fallbacks here are the *only* surviving copies of that pre-enrichment
 * fallback — they exist precisely so no call site has to repeat it
 * (search-sources.mjs used to, and that duplication is what let the two probe
 * gates drift apart). New code should call this predicate rather than adding
 * another fallback read of its own.
 *
 * @param {object} [source]
 * @returns {boolean}
 */
export function isProbeAuthoritative(source) {
  const cap = source?.capabilities?.articles;
  const probeAuthoritative = cap?.probeAuthoritative ?? source?.probeAuthoritative;
  if (probeAuthoritative === false) return false;
  const needsAuth = cap?.needsAuth ?? source?.needsAuth;
  return needsAuth !== true;
}

/**
 * #285/#888: source-aware entry point over {@link judgeUrlProbe}.
 *
 * Call sites must turn probe outcomes into verdicts through here, not through
 * judgeUrlProbe directly — the source-less judge cannot know it is looking at
 * a login wall (#317) or a geo-redirected source (#888), which is exactly how
 * #317's pre-flight fix left the quarantine recheck path judging auth-walled
 * sources dead.
 *
 * @param {object} [source]
 * @param {object} probe - see judgeUrlProbe
 * @returns {{dead: boolean, reason: string|null, detail: string, probeSkipped?: true}}
 */
export function judgeUrlProbeForSource(source, probe = {}) {
  if (!isProbeAuthoritative(source)) {
    return {
      dead: false,
      reason: null,
      detail:
        "login-gated or geo/cookie-redirected source — the unauthenticated probe cannot judge it (#285/#888)",
      probeSkipped: true,
    };
  }
  return judgeUrlProbe(probe);
}

/**
 * #1671: is this source's *primary* layer an API, with the CDP page only as a
 * fallback?
 *
 * The quarantine recheck probes the registered CDP search URL. For an
 * API-primary source that URL is not the source: a page that answers 404/403
 * behind a login wall says nothing about an API that is alive. `weibo_hot` is
 * the demonstration — 60s API HTTP 200 with 50 hot items, `s.weibo.com`
 * answering 404, and 13 consecutive `dead-url-recheck` zeros because the page
 * probe condemned the whole source. The recheck must not let the page speak for
 * a layer the source does not depend on.
 *
 * Reads the enriched capability only (Rule #199 2.6 — no new pre-enrichment
 * `?? source.x` fallback reads): `enrichWithCapabilities` copies
 * `accessMethod.primary` into `capabilities.articles.method` and keeps
 * `apiSearch` there, and every production caller reaches this module with
 * enriched sources.
 *
 * @param {object} [source]
 * @returns {boolean}
 */
function isApiPrimarySource(source) {
  const cap = source?.capabilities?.articles;
  return cap?.method === "api" && Boolean(cap?.apiSearch);
}

/**
 * #285/#888/#1671: decide what a quarantine recheck for this source may do.
 *
 * Three outcomes, all fail-open in the direction of actually trying:
 *
 * - `skip` — the probe judged the URL dead. Only reachable for sources the
 *   probe can speak for, so the death verdict is trustworthy.
 * - `attempt` + `releaseNow: true` — the probe says the URL is alive, so the
 *   prior quarantine is lifted and the source is retried.
 * - `attempt` + `releaseNow: false` — the probe cannot speak for this source
 *   (login-gated, geo/cookie-redirected as declared by
 *   `probeAuthoritative: false`, or API-primary as declared by
 *   {@link isApiPrimarySource}), so no probe is fired (`probeFn` untouched)
 *   and no verdict exists. The recheck window is spent on one supervised
 *   collection instead: if it yields articles the health fold clears the
 *   quarantine, and if it does not the streak — and the quarantine — stay
 *   untouched. Releasing preemptively here would gift every such source a free
 *   streak reset every QUARANTINE_RECHECK_DAYS regardless of whether it
 *   actually came back.
 *
 * @param {object} args
 * @param {object} args.source
 * @param {string|null} args.searchUrl - registered search URL for the source
 * @param {(url: string) => Promise<object>} [args.probeFn]
 * @returns {Promise<{action: "skip"|"attempt", releaseNow: boolean, verdict: object, probe: object}>}
 */
export async function planQuarantineRecheck({ source, searchUrl, probeFn } = {}) {
  if (!searchUrl) {
    const verdict = { dead: false, reason: null, detail: "no registered search url" };
    return {
      action: "attempt",
      releaseNow: true,
      verdict,
      probe: {
        at: Date.now(),
        url: null,
        httpStatus: null,
        finalUrl: null,
        ...verdict,
        recheck: true,
      },
    };
  }
  if (isApiPrimarySource(source)) {
    // #1671: the CDP page is a fallback for this source, so its 404/403 cannot
    // condemn the API. Spend the window on one supervised collection and let
    // the health fold decide on real output (articles clear the quarantine, a
    // zero keeps it).
    const verdict = {
      dead: false,
      reason: null,
      detail: "API-primary source — the CDP page probe cannot judge it (#1671)",
      probeSkipped: true,
    };
    return {
      action: "attempt",
      releaseNow: false,
      verdict,
      probe: {
        at: Date.now(),
        url: searchUrl,
        httpStatus: null,
        finalUrl: null,
        ...verdict,
        recheck: true,
      },
    };
  }
  const raw = isProbeAuthoritative(source)
    ? ((await probeFn?.(searchUrl)) ?? { httpStatus: null, finalUrl: null })
    : { httpStatus: null, finalUrl: null };
  const verdict = judgeUrlProbeForSource(source, { searchUrl, ...raw });
  const probe = {
    at: Date.now(),
    url: searchUrl,
    ...raw,
    reason: verdict.reason,
    detail: verdict.detail,
    recheck: true,
  };
  if (verdict.dead) {
    return { action: "skip", releaseNow: false, verdict, probe };
  }
  // A probe-unauthoritative source (login-gated or geo/cookie-redirected)
  // never reached the probe, so there is no verdict to release it on —
  // supervised attempt instead of a preemptive clear.
  return { action: "attempt", releaseNow: !verdict.probeSkipped, verdict, probe };
}

/**
 * #269 Phase 1: split a search keyword into matchable tokens.
 * Chinese keywords (no spaces) survive as whole tokens — substring matching
 * applies. ASCII tokens match as whole words downstream; tokens shorter than
 * 2 chars are dropped ("V" alone would match everywhere).
 *
 * @param {string} keyword
 * @returns {string[]}
 */
function keywordTokens(keyword) {
  const kw = (keyword ?? "").trim();
  if (!kw) return [];
  return kw
    .split(/[\s,，、;；|/+\-]+/)
    .map((t) => t.trim())
    .filter((t) => [...t].length >= 2);
}

/**
 * Whether one article (title/url) shows any token of the keyword.
 * Chinese tokens match by substring; pure-ASCII tokens match as whole words
 * (case-insensitive) so "V4" doesn't hit "V40".
 *
 * @param {string} keyword
 * @param {{title?: string, url?: string}} article
 * @returns {boolean}
 */
export function isKeywordRelevant(keyword, article) {
  const tokens = keywordTokens(keyword);
  if (tokens.length === 0) return true; // no keyword → cannot judge → pass
  // Chinese keywords often live in URLs percent-encoded (e.g. %E8%AE%AF%E9%A3%9E)
  let urlText = article?.url ?? "";
  try {
    urlText = decodeURIComponent(urlText);
  } catch {
    // keep the raw url — malformed escapes must not break matching
  }
  const haystack = `${article?.title ?? ""}\n${urlText}`;
  for (const token of tokens) {
    if (/^[\x20-\x7E]+$/.test(token)) {
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${escaped}\\b`, "i").test(haystack)) return true;
    } else if (haystack.toLowerCase().includes(token.toLowerCase())) {
      return true;
    }
  }
  return false;
}

/**
 * #269 Phase 1: relevance verdict for one source's result set.
 *
 * Invalid (false positive) only when the set is large (>= minResults) AND 0%
 * of items show the keyword. Fail-open in every other direction: no keyword,
 * small sets, or any hits → not invalid.
 *
 * @param {string|null} keyword
 * @param {Array<{title?: string, url?: string}>} articles
 * @param {{minResults?: number}} [opts]
 * @returns {{invalid: boolean, hits: number, total: number}}
 */
export function judgeRelevance(keyword, articles, opts = {}) {
  const minResults = opts.minResults ?? RELEVANCE_MIN_RESULTS;
  const list = Array.isArray(articles) ? articles : [];
  const total = list.length;
  if (!keywordTokens(keyword).length || total < minResults) {
    return { invalid: false, hits: total, total };
  }
  const hits = list.filter((a) => isKeywordRelevant(keyword, a)).length;
  return { invalid: hits === 0, hits, total };
}

/**
 * #269 Phase 1: quarantine gate for a health record.
 *
 * @param {object|null} record - health record for one source (null = unknown)
 * @param {number} now - current timestamp
 * @returns {{quarantined: boolean, recheckDue: boolean}}
 */
export function isQuarantined(record, now) {
  if (!record?.quarantined) return { quarantined: false, recheckDue: false };
  const recheckDue =
    typeof record.quarantinedAt === "number" &&
    now - record.quarantinedAt >= QUARANTINE_RECHECK_DAYS * 24 * 60 * 60 * 1000;
  return { quarantined: true, recheckDue };
}

/**
 * #269 Phase 1: clear the quarantine flags on a loaded health log in place
 * (used when a recheck probe passes or a source recovers). Returns the record
 * or null when the source is unknown. Fields-only change — old logs stay valid.
 *
 * @param {object|null} log - loaded health log ({version, sources})
 * @param {string} name
 * @returns {object|null} the cleared record
 */
export function clearQuarantine(log, name) {
  const record = log?.sources?.[name];
  if (!record) return null;
  delete record.quarantined;
  delete record.quarantinedAt;
  delete record.quarantineReason;
  record.consecutiveZeroRuns = 0;
  return record;
}

/**
 * #305 B: merge per-call ledger entries into one entry per name for a run.
 *
 * The pool may serve several sources in one run; folding each call's entries
 * straight into updateSourceHealth would double-count the zero-streak within
 * the run. The first entry seen for a name sets the record's shape (count and
 * zeroReason if present); each later entry only raises count — a delivery in
 * any call wins (count = max, zeroReason dropped), and a later zero never
 * backfills a zeroReason onto a delivery. Output feeds directly into
 * updateSourceHealth.
 *
 * @param {Array<{name: string, count: number, zeroReason?: string}>} entries
 * @returns {Array<{name: string, count: number, zeroReason?: string}>}
 */
export function mergeRunEntries(entries) {
  const merged = new Map();
  for (const entry of entries ?? []) {
    if (!entry?.name) continue;
    const prev = merged.get(entry.name);
    if (!prev) {
      merged.set(entry.name, { ...entry });
      continue;
    }
    prev.count = Math.max(prev.count ?? 0, entry.count ?? 0);
    if ((prev.count ?? 0) > 0) delete prev.zeroReason;
  }
  return [...merged.values()];
}

/**
 * Fold one run's per-source outcomes into the health log.
 *
 * @param {object|null} prevLog - previously loaded health log (null = fresh)
 * @param {Array<{name: string, count: number, zeroReason?: string, probe?: object, recheck?: boolean}>} runEntries
 *   per-source collected-article counts for THIS run (sources that threw are
 *   excluded by the caller — they are already visible in failedSources).
 *   #269 Phase 1 extras: zeroReason labels why the run produced nothing
 *   ("zero-results" | "invalid-relevance" | "dead-url" | "dead-url-recheck" |
 *   "script-error" — #308 broken extraction script);
 *   probe persists the pre-flight URL probe outcome for observability.
 *   #1876: `recheck: true` marks a run that spent a quarantine recheck window
 *   on this source (dead-url probe verdict or a supervised attempt) — when it
 *   still produces nothing, `quarantinedAt` is refreshed to `now` so the next
 *   recheck waits another QUARANTINE_RECHECK_DAYS.
 *   #322: every zero event is also appended to the bounded `recentZeros`
 *   history (timestamp + reason) and counted in `zeroRunsTotal`, so the zero
 *   rate of login-gated sources stays measurable instead of being reduced to
 *   a single counter and the last timestamp.
 * @param {object} [opts]
 * @param {number} [opts.now] - timestamp override (tests)
 * @returns {{version: 1, sources: Record<string, object>}}
 */
export function updateSourceHealth(prevLog, runEntries, opts = {}) {
  const now = opts.now ?? Date.now();
  const sources = { ...(prevLog?.sources ?? {}) };
  for (const entry of runEntries ?? []) {
    if (!entry?.name) continue;
    const prev = sources[entry.name] ?? {
      consecutiveZeroRuns: 0,
      lastZeroAt: null,
      lastOkAt: null,
    };
    const probeFields = entry.probe ? { lastProbe: entry.probe } : {};
    if ((entry.count ?? 0) > 0) {
      const recovered = { ...prev, consecutiveZeroRuns: 0, lastOkAt: now, ...probeFields };
      // A recovering source clears its quarantine (#269 Phase 1).
      delete recovered.quarantined;
      delete recovered.quarantinedAt;
      delete recovered.quarantineReason;
      sources[entry.name] = recovered;
    } else {
      const next = {
        ...prev,
        consecutiveZeroRuns: (prev.consecutiveZeroRuns ?? 0) + 1,
        lastZeroAt: now,
        // #322: keep a bounded history of zero events (newest last) so the
        // zero rate and its spacing stay measurable; the cumulative counter
        // survives ring overflow.
        recentZeros: [
          ...(prev.recentZeros ?? []),
          { at: now, ...(entry.zeroReason ? { reason: entry.zeroReason } : {}) },
        ].slice(-ZERO_HISTORY_LIMIT),
        zeroRunsTotal: (prev.zeroRunsTotal ?? 0) + 1,
        ...(entry.zeroReason ? { lastZeroReason: entry.zeroReason } : {}),
        ...probeFields,
      };
      if (entry.recheck && prev.quarantined) {
        // #1876: a failed recheck must restart the wait window. Without this
        // `quarantinedAt` keeps the original date, so isQuarantined().recheckDue
        // stays true on every following run and the source is re-probed (or
        // handed a supervised attempt) every run instead of once per
        // QUARANTINE_RECHECK_DAYS — weibo_hot was retried 30 runs straight.
        next.quarantined = true;
        next.quarantinedAt = now;
        next.quarantineReason = prev.quarantineReason ?? entry.zeroReason ?? "zero-results";
      } else if ((next.consecutiveZeroRuns ?? 0) >= QUARANTINE_THRESHOLD && !prev.quarantined) {
        next.quarantined = true;
        next.quarantinedAt = now;
        next.quarantineReason = entry.zeroReason ?? "zero-results";
      }
      sources[entry.name] = next;
    }
  }
  return { version: 1, sources };
}

/**
 * Derive this run's zero-result sources from the layer trajectory.
 *
 * A source is zero-result when every recorded layer produced 0 results.
 * Layers that were skipped (e.g. `skipped-same-url-as-api` — apiSearch and
 * CDP hit the same endpoint by design, issue #66) carry an explicit reason
 * so reviewers can tell "no next layer by design" from "all layers broken".
 *
 * @param {Array<{source: string, layer: string, count: number|null, reason?: string}>} attempts
 * @returns {Array<{source: string, attempts: Array, totalResults: number}>}
 */
export function deriveZeroResultSources(attempts) {
  if (!Array.isArray(attempts) || attempts.length === 0) return [];
  const bySource = new Map();
  for (const e of attempts) {
    if (!bySource.has(e.source)) bySource.set(e.source, []);
    bySource.get(e.source).push(e);
  }
  const zero = [];
  for (const [source, events] of bySource) {
    // #1663: an `unconfigured` event means the source's askable layer never
    // ran (its key is absent) — that is a configuration state, not a dead
    // selector, so the source is not a zero-result source for this run even
    // if a fallback layer also returned nothing.
    // #1693: same ruling for `service-unavailable` (a local sidecar that could
    // not start) — environment state, not a source verdict.
    if (events.some((e) => e.reason === "unconfigured" || e.reason === "service-unavailable")) {
      continue;
    }
    const totalResults = events.reduce((sum, e) => sum + (e.count ?? 0), 0);
    if (totalResults === 0) {
      zero.push({ source, attempts: events, totalResults });
    }
  }
  return zero;
}
