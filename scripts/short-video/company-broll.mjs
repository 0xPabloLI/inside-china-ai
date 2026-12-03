#!/usr/bin/env node
/**
 * Company b-roll resolver.
 *
 * The asset library carries a company layer for footage that is not news:
 * offices, campuses, executives on stage, work floors, product and hardware
 * beauty shots. When a story's own news material is thin, Stage 0 looks here
 * before it searches again, so a company video never opens on a blank card.
 *
 * Catalog entries opt in with two extra keys:
 *
 *   company: huawei            # string or list of slugs
 *   broll_role: [office, exec] # office|campus|exec|workfloor|product|hardware|event|car|generic
 *
 * Usage:
 *   node scripts/short-video/company-broll.mjs --company huawei
 *   node scripts/short-video/company-broll.mjs --company tencent --role office,exec
 *   node scripts/short-video/company-broll.mjs --company nio --json --limit 4
 *   node scripts/short-video/company-broll.mjs --list-companies
 *
 * Falls back to `company: generic` entries when a company has nothing yet, and
 * says so on stderr, so a thin library is visible instead of silent.
 *
 * Exit: 0 = ran (even when empty), 1 = catalog missing/unreadable, 2 = usage.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as yaml from "js-yaml";

const ROOT = dirname(fileURLToPath(import.meta.url));
const CATALOG = join(ROOT, "assets", "catalog.yml");

const ROLE_ORDER = [
  "car",
  "product",
  "hardware",
  "exec",
  "workfloor",
  "office",
  "campus",
  "event",
  "generic",
];

function parseArgs(argv) {
  const args = { companies: [], roles: [], json: false, limit: 0, listCompanies: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--company") {
      args.companies.push(
        ...String(argv[++i] ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    } else if (token === "--role") {
      args.roles.push(
        ...String(argv[++i] ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    } else if (token === "--json") {
      args.json = true;
    } else if (token === "--limit") {
      args.limit = Number(argv[++i] ?? 0) || 0;
    } else if (token === "--list-companies") {
      args.listCompanies = true;
    } else if (token === "--help" || token === "-h") {
      console.log(
        "usage: company-broll.mjs --company <slug> [--role office,exec] [--json] [--limit N] | --list-companies",
      );
      process.exit(0);
    } else {
      console.error(`unknown argument: ${token}`);
      process.exit(2);
    }
  }
  return args;
}

function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function loadEntries() {
  if (!existsSync(CATALOG)) {
    console.error(`catalog not found: ${CATALOG}`);
    process.exit(1);
  }
  const parsed = yaml.load(readFileSync(CATALOG, "utf8"));
  if (!Array.isArray(parsed)) {
    console.error("catalog.yml is not a list");
    process.exit(1);
  }
  return parsed;
}

function roleRank(entry) {
  const roles = asArray(entry.broll_role).map((r) => String(r).toLowerCase());
  const ranks = roles.map((r) => {
    const idx = ROLE_ORDER.indexOf(r);
    return idx === -1 ? ROLE_ORDER.length : idx;
  });
  return ranks.length ? Math.min(...ranks) : ROLE_ORDER.length;
}

const args = parseArgs(process.argv.slice(2));
const entries = loadEntries();

const companyEntries = entries.filter((entry) => asArray(entry.company).length > 0);

if (args.listCompanies) {
  const byCompany = new Map();
  for (const entry of companyEntries) {
    for (const company of asArray(entry.company)) {
      const key = String(company).toLowerCase();
      byCompany.set(key, (byCompany.get(key) ?? 0) + 1);
    }
  }
  for (const [company, count] of [...byCompany.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`${company}\t${count}`);
  }
  process.exit(0);
}

if (args.companies.length === 0) {
  console.error("need --company <slug> (try --list-companies)");
  process.exit(2);
}

const wanted = new Set(args.companies.map((c) => c.toLowerCase()));
const roleFilter = new Set(args.roles.map((r) => r.toLowerCase()));

function matches(entry) {
  const companies = asArray(entry.company).map((c) => String(c).toLowerCase());
  if (!companies.some((c) => wanted.has(c))) return false;
  if (roleFilter.size === 0) return true;
  const roles = asArray(entry.broll_role).map((r) => String(r).toLowerCase());
  return roles.some((r) => roleFilter.has(r));
}

let hits = companyEntries.filter(matches);
let usedFallback = false;
if (hits.length === 0) {
  hits = companyEntries.filter((entry) => {
    const companies = asArray(entry.company).map((c) => String(c).toLowerCase());
    if (!companies.includes("generic")) return false;
    if (roleFilter.size === 0) return true;
    const roles = asArray(entry.broll_role).map((r) => String(r).toLowerCase());
    return roles.some((r) => roleFilter.has(r));
  });
  usedFallback = hits.length > 0;
  if (usedFallback) {
    console.error(
      `no company b-roll for ${[...wanted].join(",")}; falling back to generic. Run a Stage 0 prefetch to fill the gap.`,
    );
  }
}

hits.sort((a, b) => roleRank(a) - roleRank(b) || String(a.file).localeCompare(String(b.file)));
if (args.limit > 0) hits = hits.slice(0, args.limit);

const rows = hits.map((entry) => {
  const absolute = resolve(ROOT, entry.file);
  return {
    file: entry.file,
    path: absolute,
    exists: existsSync(absolute),
    company: asArray(entry.company),
    role: asArray(entry.broll_role),
    type: entry.type ?? null,
    description: entry.description ?? "",
    source: entry.source ?? "",
    license: entry.license ?? "",
  };
});

if (args.json) {
  console.log(JSON.stringify(rows, null, 2));
} else if (rows.length === 0) {
  console.log(
    `no b-roll for ${[...wanted].join(",")} and no generic fallback. Record the need with: node scripts/short-video/asset-gaps.mjs --record --content <slug>`,
  );
} else {
  if (usedFallback) console.log("(generic fallback)");
  for (const row of rows) {
    const flag = row.exists ? " " : "!";
    console.log(
      `${flag} ${row.company.join("/")}\t${row.role.join(",")}\t${row.file}\t${row.description}`,
    );
  }
}
