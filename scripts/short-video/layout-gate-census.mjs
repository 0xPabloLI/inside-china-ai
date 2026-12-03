#!/usr/bin/env node
/**
 * Layout gate census — how far the layout gates are from promotion.
 *
 * `docs/specs/spec-information-layout-v2.md` §4 says promotion of a gate needs
 * "real packs at zero findings". That sentence is a measurement, not a
 * judgment: this script runs the three audits over every authored pack and
 * reports, per gate, how many packs are clean, how many carry a defect, how
 * many only lack the new field, and which findings cannot be decided before a
 * render. As of 2026-12-03 all three are FAIL gates: chart-claim and
 * attention-budget were promoted after their backlogs cleared, and
 * narrative-arc followed once the chart-at-peak rule was accepted (#1737).
 * The census keeps measuring them so a regression stays visible.
 *
 * The buckets are deliberately distinct. A pack that never declares
 * `arcRole` is not a broken arc; it is an adoption gap. Keeping the two
 * separate let the 42-pack backfill land before promotion; with adopt at 0 the
 * gate is now FAIL like the other two. The gate modules own the classification: they stamp `code` on the rows
 * that are adoption or unmeasurable, so this script never parses prose.
 *
 * It reads authored state only (`content/**\/scene-data.mjs`), so it is safe
 * to run at any time and never touches `output/`.
 *
 * Limitation: without a run's timing, the narrative gate weighs scenes
 * equally (`durationFor` falls back to 1), so "peak at N%" is percent of
 * scenes. Post-render, `verify-video.mjs` recomputes it with measured
 * durations.
 *
 * Usage:
 *   node layout-gate-census.mjs                 # human summary + per-pack rows
 *   node layout-gate-census.mjs --json          # machine-readable
 *   node layout-gate-census.mjs --pack kimi-ipo # one pack (substring match)
 *   node layout-gate-census.mjs --include-fixtures
 *
 * Exit code: 0 when at least one pack was measured; 1 when `--pack` matched
 * nothing or the walk failed. The census reports distance, it does not gate.
 */
import { existsSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { CHECK as NARRATIVE_ARC_CHECK, auditNarrativeArc } from "./lib/narrative.mjs";
import { CHECK as ATTENTION_BUDGET_CHECK, auditAttentionBudget } from "./lib/attention.mjs";
import {
  CHECK as CHART_CLAIM_CHECK,
  auditChartClaimAgreement,
} from "./lib/chart-claim-agreement.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = join(SCRIPT_DIR, "content");

/**
 * The three layout gates this census covers, in spec-table order. Each
 * `check` is the gate module's own constant, so the table can never drift
 * from what the gate stamps on its rows.
 */
export const CENSUS_GATES = Object.freeze([
  {
    key: "chart-claim",
    check: CHART_CLAIM_CHECK,
    run: (scenes) => auditChartClaimAgreement(scenes),
  },
  { key: "narrative-arc", check: NARRATIVE_ARC_CHECK, run: (scenes) => auditNarrativeArc(scenes) },
  {
    key: "attention-budget",
    check: ATTENTION_BUDGET_CHECK,
    run: (scenes) => auditAttentionBudget(scenes),
  },
]);

/**
 * Row codes the narrative gate stamps when the pack has not adopted the field
 * (`arc-role-missing`, `legacy-role-only`) or when only a run can decide the
 * row (`peak-position-unmeasurable`). Codes are a contract; prose is not.
 */
const ADOPTION_CODES = Object.freeze(["arc-role-missing", "legacy-role-only"]);
const UNMEASURABLE_CODES = Object.freeze(["peak-position-unmeasurable"]);

/**
 * What a gate row means for promotion.
 *
 * - `clean`: the gate passed.
 * - `adoption`: the pack has not adopted the field the gate reads.
 * - `unmeasurable`: authored state cannot decide this row.
 * - `finding`: a defect the pack can act on.
 *
 * @param {{level: string, code?: string}} row
 * @returns {"clean"|"adoption"|"unmeasurable"|"finding"}
 */
export function classifyRow(row) {
  if (row.level === "pass") return "clean";
  if (UNMEASURABLE_CODES.includes(row.code)) return "unmeasurable";
  if (ADOPTION_CODES.includes(row.code)) return "adoption";
  return "finding";
}

/**
 * Run the three gates over one pack's scenes.
 *
 * @param {Array<object>} scenes
 * @returns {Array<{gate: string, check: string, kind: "finding"|"adoption"|"unmeasurable", detail: string, fix?: string}>}
 */
export function censusPack(scenes) {
  const out = [];
  for (const gate of CENSUS_GATES) {
    let rows;
    try {
      rows = gate.run(scenes);
    } catch (error) {
      out.push({
        gate: gate.key,
        check: gate.check,
        kind: "finding",
        detail: `gate threw: ${error instanceof Error ? error.message : String(error)}`,
      });
      continue;
    }
    for (const row of rows) {
      const kind = classifyRow(row);
      if (kind === "clean") continue;
      out.push({ gate: gate.key, check: gate.check, kind, detail: row.detail ?? "", fix: row.fix });
    }
  }
  return out;
}

/**
 * Rows for a pack whose `scene-data.mjs` could not be loaded. A load failure
 * is its own bucket: counting it against one gate would inflate that gate and
 * hand the other two a clean bill they never earned.
 *
 * @param {string} pack
 * @param {unknown} error
 * @returns {{pack: string, rows: Array<object>, loadError: string}}
 */
export function loadErrorEntry(pack, error) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    pack,
    loadError: message,
    rows: CENSUS_GATES.map((gate) => ({
      gate: gate.key,
      check: gate.check,
      kind: "load-error",
      detail: `pack failed to load: ${message}`,
    })),
  };
}

/**
 * Per-gate totals over many packs.
 *
 * A pack counts once per bucket; `findings` / `adoptions` / `unmeasurable`
 * count rows.
 *
 * @param {Array<{pack: string, rows: Array<{gate: string, kind: string}>}>} packs
 * @returns {Array<object>}
 */
export function summarize(packs) {
  const BUCKETS = ["finding", "adoption", "unmeasurable", "load-error"];
  return CENSUS_GATES.map((gate) => {
    const packsByBucket = Object.fromEntries(BUCKETS.map((bucket) => [bucket, new Set()]));
    const counts = Object.fromEntries(BUCKETS.map((bucket) => [bucket, 0]));
    for (const pack of packs) {
      for (const row of pack.rows) {
        if (row.gate !== gate.key) continue;
        if (!(row.kind in packsByBucket)) continue;
        packsByBucket[row.kind].add(pack.pack);
        counts[row.kind] += 1;
      }
    }
    const dirty = BUCKETS.reduce((sum, bucket) => sum + packsByBucket[bucket].size, 0);
    return {
      gate: gate.key,
      check: gate.check,
      packs: packs.length,
      cleanPacks: packs.length - dirty,
      defectPacks: packsByBucket.finding.size,
      adoptionPacks: packsByBucket.adoption.size,
      unmeasurablePacks: packsByBucket.unmeasurable.size,
      loadErrorPacks: packsByBucket["load-error"].size,
      findings: counts.finding,
      adoptions: counts.adoption,
      unmeasurable: counts.unmeasurable,
      loadErrors: counts["load-error"],
    };
  });
}

/**
 * Every `scene-data.mjs` under a content root, as pack ids relative to it.
 *
 * @param {string} root
 * @param {{includeFixtures?: boolean}} [opts]
 * @returns {string[]}
 */
export function discoverPacks(root, opts = {}) {
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const name = entry.name;
      if (!opts.includeFixtures && name.startsWith("_")) continue;
      const child = join(dir, name);
      if (existsSync(join(child, "scene-data.mjs"))) {
        found.push(relative(root, child));
      }
      walk(child);
    }
  };
  walk(root);
  return found.sort();
}

async function loadScenes(absoluteDir) {
  const mod = await import(pathToFileURL(join(absoluteDir, "scene-data.mjs")).href);
  const scenes = mod.scenes ?? mod.default;
  if (!Array.isArray(scenes)) {
    throw new Error("scene-data.mjs exports neither `scenes` nor a default array");
  }
  return scenes;
}

function formatTable(summary, packCount, skipped) {
  const lines = [];
  lines.push(`Layout gate census — ${new Date().toISOString().slice(0, 10)}`);
  lines.push(`packs: ${packCount}${skipped ? ` (fixtures skipped: ${skipped})` : ""}`);
  lines.push("");
  const head = ["gate", "defect", "adopt", "clean", "unmeas", "load"];
  const widths = [52, 7, 6, 6, 7, 5];
  lines.push(head.map((h, i) => h.padEnd(widths[i])).join(""));
  for (const row of summary) {
    lines.push(
      [
        row.gate.padEnd(widths[0]),
        String(row.defectPacks).padEnd(widths[1]),
        String(row.adoptionPacks).padEnd(widths[2]),
        String(row.cleanPacks).padEnd(widths[3]),
        String(row.unmeasurablePacks).padEnd(widths[4]),
        String(row.loadErrorPacks).padEnd(widths[5]),
      ].join(""),
    );
  }
  lines.push("");
  lines.push("defect = packs with a real finding; adopt = packs missing the field the gate reads;");
  lines.push(
    "clean = none of the above; unmeas = decidable only after a run; load = pack failed to load.",
  );
  lines.push("Counts are per pack.");
  return lines.join("\n");
}

async function main(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const packArg = (() => {
    const index = argv.indexOf("--pack");
    return index >= 0 ? argv[index + 1] : null;
  })();
  const includeFixtures = flags.has("--include-fixtures");
  const asJson = flags.has("--json");

  const all = discoverPacks(CONTENT_DIR, { includeFixtures: includeFixtures || Boolean(packArg) });
  const selected = packArg ? all.filter((pack) => pack.includes(packArg)) : all;
  const skipped = discoverPacks(CONTENT_DIR, { includeFixtures: true }).length - all.length;
  if (selected.length === 0) {
    console.error(`no packs matched${packArg ? ` "${packArg}"` : ""}`);
    return 1;
  }

  const packs = [];
  for (const pack of selected) {
    try {
      const scenes = await loadScenes(join(CONTENT_DIR, pack));
      packs.push({ pack, rows: censusPack(scenes) });
    } catch (error) {
      packs.push(loadErrorEntry(pack, error));
    }
  }

  const summary = summarize(packs);
  const loadErrors = packs
    .filter((pack) => pack.loadError)
    .map(({ pack, loadError }) => ({ pack, loadError }));
  if (asJson) {
    process.stdout.write(`${JSON.stringify({ summary, loadErrors, packs }, null, 2)}\n`);
    return 0;
  }

  console.log(formatTable(summary, selected.length, skipped));
  for (const error of loadErrors) {
    console.log(`\n[load-error] ${error.pack}: ${error.loadError}`);
  }
  for (const pack of packs) {
    const rows = pack.rows.filter((row) => row.kind !== "load-error");
    if (rows.length === 0) continue;
    console.log(`\n${pack.pack}`);
    for (const row of rows) {
      console.log(`  [${row.gate}/${row.kind}] ${row.detail}`);
    }
  }
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
      process.exit(1);
    });
}
