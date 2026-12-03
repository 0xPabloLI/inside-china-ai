#!/usr/bin/env node
/**
 * Layout gate census — how far the three advisory gates are from promotion.
 *
 * `docs/specs/spec-information-layout-v2.md` §4 says promotion of
 * `checkChartClaimAgreement`, `checkNarrativeArc` and `checkAttentionBudget`
 * "requires real packs at zero findings". That sentence is a measurement, not
 * a judgment: this script runs the three audits over every authored pack and
 * reports, per gate, how many packs are clean, how many carry a defect, how
 * many only lack the new field, and which findings cannot be decided before a
 * render.
 *
 * The four outcomes are deliberately distinct. A pack that never declares
 * `arcRole` is not a broken arc; it is an adoption gap, and promoting the gate
 * to FAIL would fail two thirds of the library for a field nobody filled in
 * yet. A pack whose peak sits at 69% is a defect.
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
 * Exit code is always 0: the census reports distance, it does not gate.
 */
import { readdirSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { auditNarrativeArc } from "./lib/narrative.mjs";
import { auditAttentionBudget } from "./lib/attention.mjs";
import { auditChartClaimAgreement } from "./lib/chart-claim-agreement.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = join(SCRIPT_DIR, "content");

/**
 * The three editorial gates this census covers, in spec-table order.
 * `check` matches the row's `check` string exactly.
 */
export const CENSUS_GATES = Object.freeze([
  {
    key: "chart-claim",
    check: "Chart claim agreement (data labels, time window, pin window)",
    run: (scenes) => auditChartClaimAgreement(scenes),
  },
  {
    key: "narrative-arc",
    check: "Narrative arc (E/I/P/R, one peak at 35–65%)",
    run: (scenes) => auditNarrativeArc(scenes),
  },
  {
    key: "attention-budget",
    check: "Attention budget (one cue per scene, no 3× same layout)",
    run: (scenes) => auditAttentionBudget(scenes),
  },
]);

/**
 * A finding the gate cannot decide from authored state: the peak's position
 * needs measured durations, which only exist after a voiceover run.
 */
const UNMEASURABLE_PREFIX = "Peak position cannot be computed";

/**
 * A finding that asks for a field the pack never had, rather than reporting a
 * defect in what the pack does say. These are the two narrative-arc rows the
 * audit emits when `arcRole` is absent or only legacy codes exist.
 */
const ADOPTION_PREFIXES = Object.freeze(["No scene declares `arcRole`", "No explicit `arcRole`"]);

/**
 * What a gate row means for promotion.
 *
 * - `clean`: the gate passed.
 * - `adoption`: the pack has not adopted the field the gate reads.
 * - `unmeasurable`: authored state cannot decide this row.
 * - `finding`: a defect the pack can act on.
 *
 * @param {{level: string, detail?: string}} row
 * @returns {"clean"|"adoption"|"unmeasurable"|"finding"}
 */
export function classifyRow(row) {
  if (row.level === "pass") return "clean";
  const detail = typeof row.detail === "string" ? row.detail : "";
  if (detail.startsWith(UNMEASURABLE_PREFIX)) return "unmeasurable";
  if (ADOPTION_PREFIXES.some((prefix) => detail.startsWith(prefix))) return "adoption";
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
 * Per-gate totals over many packs.
 *
 * A pack counts once per bucket; `findings` / `adoptions` / `unmeasurable`
 * count rows.
 *
 * @param {Array<{pack: string, rows: Array<{gate: string, kind: string}>}>} packs
 * @returns {Array<object>}
 */
export function summarize(packs) {
  return CENSUS_GATES.map((gate) => {
    const buckets = { finding: new Set(), adoption: new Set(), unmeasurable: new Set() };
    const counts = { finding: 0, adoption: 0, unmeasurable: 0 };
    for (const pack of packs) {
      for (const row of pack.rows) {
        if (row.gate !== gate.key) continue;
        if (!(row.kind in buckets)) continue;
        buckets[row.kind].add(pack.pack);
        counts[row.kind] += 1;
      }
    }
    return {
      gate: gate.key,
      check: gate.check,
      packs: packs.length,
      cleanPacks:
        packs.length - buckets.finding.size - buckets.adoption.size - buckets.unmeasurable.size,
      defectPacks: buckets.finding.size,
      adoptionPacks: buckets.adoption.size,
      unmeasurablePacks: buckets.unmeasurable.size,
      findings: counts.finding,
      adoptions: counts.adoption,
      unmeasurable: counts.unmeasurable,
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
  const head = ["gate", "defect", "adopt", "clean", "unmeas"];
  const widths = [52, 7, 6, 6, 7];
  lines.push(head.map((h, i) => h.padEnd(widths[i])).join(""));
  for (const row of summary) {
    lines.push(
      [
        row.gate.padEnd(widths[0]),
        String(row.defectPacks).padEnd(widths[1]),
        String(row.adoptionPacks).padEnd(widths[2]),
        String(row.cleanPacks).padEnd(widths[3]),
        String(row.unmeasurablePacks).padEnd(widths[4]),
      ].join(""),
    );
  }
  lines.push("");
  lines.push("defect = packs with a real finding; adopt = packs missing the field the gate reads;");
  lines.push("clean = neither; unmeas = decidable only after a run. Counts are per pack.");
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
      packs.push({
        pack,
        rows: [
          {
            gate: CENSUS_GATES[0].key,
            check: CENSUS_GATES[0].check,
            kind: "finding",
            detail: `pack failed to load: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
      });
    }
  }

  const summary = summarize(packs);
  if (asJson) {
    process.stdout.write(`${JSON.stringify({ summary, packs }, null, 2)}\n`);
    return 0;
  }

  console.log(formatTable(summary, selected.length, skipped));
  for (const pack of packs) {
    if (pack.rows.length === 0) continue;
    console.log(`\n${pack.pack}`);
    for (const row of pack.rows) {
      console.log(`  [${row.gate}/${row.kind}] ${row.detail}`);
    }
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
