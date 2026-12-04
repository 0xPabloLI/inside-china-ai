#!/usr/bin/env node
/**
 * vertical-sources.mjs — Stage 0 lookup for entity → vertical sources (#1696 Phase 2).
 *
 * Usage:
 *   node scripts/short-video/vertical-sources.mjs --entity "AgiBot"
 *   node scripts/short-video/vertical-sources.mjs --entity "智元" --json
 *   node scripts/short-video/vertical-sources.mjs --list [--json]
 *   node scripts/short-video/vertical-sources.mjs --platforms [--json]
 *   node scripts/short-video/vertical-sources.mjs --entity "Foo" --registry <path>
 *
 * Exit codes: 0 answer produced (including needs_discovery), 2 bad usage.
 */
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_REGISTRY_URL,
  listEntities,
  loadRegistry,
  resolveEntity,
} from "./lib/vertical-sources.mjs";
import { listPlatforms } from "./lib/vertical-platforms.mjs";

const parseArgs = (args) => {
  const flag = (name) => {
    const index = args.indexOf(`--${name}`);
    return index >= 0 && index + 1 < args.length && !args[index + 1].startsWith("--")
      ? args[index + 1]
      : null;
  };
  return {
    entity: flag("entity"),
    registry: flag("registry"),
    json: args.includes("--json"),
    list: args.includes("--list"),
    platforms: args.includes("--platforms"),
  };
};

const pct = (value) => (typeof value === "number" ? `${Math.round(value * 100)}%` : "n/a");

const printEntity = (result, out) => {
  if (!result.matched) {
    out(`No registered source for "${result.query}".`);
    out("needs_discovery: true");
    out(
      "next: find the official account on TikTok/Douyin/Xiaohongshu/Bilibili/YouTube, verify it, then add it to scripts/short-video/config/vertical-sources.json",
    );
    return;
  }
  out(`${result.matched.name} (${result.matched.id}) — match ${result.match_type}`);
  if (!result.sources.length) {
    out("  no registered source — needs_discovery");
    return;
  }
  for (const source of result.sources) {
    const sample =
      source.sample_size && source.native_count != null
        ? ` (${source.native_count}/${source.sample_size} ${source.sample_surface ?? "shorts"})`
        : "";
    out(
      `  ${source.priority} · ${source.platform} · ${source.handle ?? source.url} · native ${pct(
        source.native_ratio,
      )}${sample} · ${source.status}`,
    );
    out(`      ${source.url}`);
    if (source.notes) out(`      ${source.notes}`);
  }
  const c = result.coverage;
  out(
    `  coverage: vertical_ready=${c.vertical_ready} stale_only=${c.stale_only} horizontal_only=${c.horizontal_only}`,
  );
  if (c.needs_discovery) out("  next: needs_discovery — add an official account first");
};

const printList = (items, out) => {
  const ready = items.filter((item) => item.coverage.vertical_ready).length;
  const withSource = items.filter((item) => item.source_count > 0).length;
  out(`${items.length} entities · ${withSource} with a source · ${ready} vertical-ready`);
  for (const item of items) {
    const top = item.top
      ? `${item.top.priority} ${item.top.platform} ${item.top.handle ?? ""}`
      : "needs_discovery";
    out(`- ${item.name} (${item.id}) · ${item.source_count} source(s) · ${top}`);
  }
};

const printPlatforms = (items, out) => {
  out(`${items.length} platform adapters`);
  for (const item of items) {
    out(
      `- ${item.id} · ${item.harvest} · access ${item.access} · login ${item.login} · ${item.rate_limit.requests_per_hour}/h`,
    );
    out(`  ${item.adapter} · ${item.reason}`);
  }
};

export async function runCli(args, opts = {}) {
  const out = opts.stdout ?? ((line) => console.log(line));
  const options = parseArgs(args);
  if (options.platforms) {
    const items = listPlatforms();
    if (options.json) out(JSON.stringify({ count: items.length, platforms: items }, null, 2));
    else printPlatforms(items, out);
    return 0;
  }
  const registry = loadRegistry(options.registry ?? DEFAULT_REGISTRY_URL);

  if (options.list) {
    const items = listEntities(registry);
    if (options.json) out(JSON.stringify({ count: items.length, entities: items }, null, 2));
    else printList(items, out);
    return 0;
  }
  if (!options.entity) {
    console.error("usage: vertical-sources.mjs --entity <name> | --list | --platforms [--json]");
    return 2;
  }
  const result = resolveEntity(registry, options.entity);
  if (options.json) out(JSON.stringify(result, null, 2));
  else printEntity(result, out);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli(process.argv.slice(2));
}
