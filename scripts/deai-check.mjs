#!/usr/bin/env node

/**
 * Standalone English de-AI scanner.
 *
 * Usage:
 *   node scripts/deai-check.mjs <file>
 *   node scripts/deai-check.mjs <file> --json
 *   node scripts/deai-check.mjs <file> --profile voice
 *
 * Exit codes: 0 = no blockers, 1 = at least one blocker, 2 = bad invocation.
 * Warnings never change the exit code.
 */

import fs, { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hasBlocker, scanDeAi } from "./lib/deai-rules.mjs";

const PROFILES = new Set(["article", "voice"]);

function usage() {
  console.log(
    "Usage: node scripts/deai-check.mjs <file> [--json] [--profile article|voice]\n" +
      "Scans English prose for AI vocabulary, chatbot residue, em-dash density, and content patterns.\n" +
      "Exit 1 when a blocker is present.",
  );
}

function parseArgs(argv) {
  let file = "";
  let json = false;
  let profile = "article";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(0);
    }
    if (arg === "--json") {
      json = true;
      continue;
    }
    if (arg === "--profile") {
      profile = argv[i + 1] || "";
      if (!PROFILES.has(profile)) {
        console.error("error: --profile must be article or voice");
        process.exit(2);
      }
      i += 1;
      continue;
    }
    if (arg.startsWith("--profile=")) {
      profile = arg.slice("--profile=".length);
      if (!PROFILES.has(profile)) {
        console.error("error: --profile must be article or voice");
        process.exit(2);
      }
      continue;
    }
    if (arg.startsWith("-")) {
      console.error(`error: unknown argument ${arg}`);
      process.exit(2);
    }
    if (file) {
      console.error("error: only one file can be scanned at a time");
      process.exit(2);
    }
    file = arg;
  }
  if (!file) {
    console.error("error: missing file");
    usage();
    process.exit(2);
  }
  return { file: path.resolve(file), json, profile };
}

function main() {
  const { file, json, profile } = parseArgs(process.argv.slice(2));
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (error) {
    console.error(`error: cannot read ${file}: ${error.message}`);
    process.exit(2);
  }

  const findings = scanDeAi(text, { profile });
  const blockers = findings.filter((finding) => finding.severity === "blocker");
  const warnings = findings.filter((finding) => finding.severity === "warning");

  if (json) {
    console.log(
      JSON.stringify(
        {
          file,
          profile,
          findings,
          summary: { blockers: blockers.length, warnings: warnings.length },
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`\nDe-AI scan: ${path.relative(process.cwd(), file)} (${profile})`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    if (findings.length === 0) {
      console.log("✅ No findings");
    } else {
      for (const finding of findings) {
        const level = finding.severity === "blocker" ? "❌ BLOCKER" : "⚠️  WARNING";
        console.log(`${level} ${finding.id}: ${finding.message}`);
        console.log(`   evidence: ${finding.evidence}`);
      }
    }
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(
      `Blockers: ${blockers.length}  Warnings: ${warnings.length}  ` +
        `Result: ${hasBlocker(findings) ? "FAIL" : "PASS"}`,
    );
  }

  if (hasBlocker(findings)) process.exit(1);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
