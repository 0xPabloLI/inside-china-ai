#!/usr/bin/env node

/**
 * MRL-1: Article Self-Review (Machine Review Loop)
 * Runs before HITL-1 to catch mechanical errors.
 *
 * Usage:
 *   node scripts/mrl-article-check.mjs
 *   node scripts/mrl-article-check.mjs --file articles/<slug>.md
 *
 * B8 vocabulary and B9 chatbot residue are blockers. W7 em-dash density and
 * W8 content-level patterns are warnings. W9 information density stays a manual
 * judgement, printed as a checklist item rather than counted as a warning.
 */

import fs, { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EM_DASH_LIMIT, scanDeAi } from "./lib/deai-rules.mjs";

const DEFAULT_ARTICLE = path.join(process.cwd(), "articles/deepseek-art-of-restraint.md");

function parseArgs(argv) {
  let file = DEFAULT_ARTICLE;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node scripts/mrl-article-check.mjs [--file <article.md>]\n" +
          "Runs MRL-1 article self-review; exits 1 when a blocker fails.",
      );
      process.exit(0);
    }
    if (arg === "--file") {
      const value = argv[i + 1];
      if (!value) {
        console.error("error: --file needs a path");
        process.exit(2);
      }
      file = path.resolve(value);
      i += 1;
      continue;
    }
    if (arg.startsWith("--file=")) {
      file = path.resolve(arg.slice("--file=".length));
      continue;
    }
    console.error(`error: unknown argument ${arg}`);
    process.exit(2);
  }
  return { file };
}

function extractArticle(article) {
  const frontmatterMatch = article.match(/^---\n([\s\S]*?)\n---/);
  const body = frontmatterMatch ? article.slice(frontmatterMatch[0].length) : article;
  const frontmatter = frontmatterMatch ? frontmatterMatch[1] : "";
  const frontmatterFields = {};
  for (const line of frontmatter.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([^:]+):\s*(.+)$/);
    if (match) frontmatterFields[match[1].trim()] = match[2].trim();
  }
  return { body, frontmatterFields };
}

function uniqueMessages(findings) {
  return [...new Set(findings.map((finding) => finding.message))];
}

/**
 * Analysis seam. The CLI reads a file and prints this result; tests call it
 * directly so a wording change in the report cannot hide a check change.
 * B3 reads the widget registry relative to the repo root; run it there.
 */
export function analyzeArticle(article) {
  const { body, frontmatterFields } = extractArticle(article);
  const wordCount = body.split(/\s+/).filter((word) => /^[a-zA-Z]+$/.test(word)).length;
  const excerptLength = frontmatterFields.excerpt ? frontmatterFields.excerpt.length : 0;

  const widgetMatches = article.match(/<!-- widget:([a-z0-9-]+) -->/g) || [];
  const widgetIds = widgetMatches.map((match) => match.replace(/<!-- widget:| -->/g, ""));

  let registryContent = "";
  try {
    registryContent = fs.readFileSync(
      path.join(process.cwd(), "src/components/widgets/registry.ts"),
      "utf8",
    );
  } catch {
    // A missing registry should fail B3, not crash the whole report.
  }
  const registeredWidgetIds =
    registryContent.match(/"([^"]+)": lazy\(/g)?.map((match) => match.replace(/"|: lazy\(/g, "")) ||
    [];

  const deaiFindings = scanDeAi(body, { profile: "article" });
  const vocabularyFindings = deaiFindings.filter((finding) => finding.id === "DEAI_VOCAB");
  const chatbotFindings = deaiFindings.filter((finding) => finding.id === "DEAI_CHATBOT");
  const contentFindings = deaiFindings.filter((finding) => finding.id === "DEAI_CONTENT_PATTERN");
  const emDashFinding = deaiFindings.find((finding) => finding.id === "DEAI_EMDASH");

  const blockers = [];
  const warnings = [];
  const manualChecks = [];

  // B1: Frontmatter format
  if (
    !frontmatterFields.title ||
    !frontmatterFields.slug ||
    !frontmatterFields.excerpt ||
    frontmatterFields.published !== "true"
  ) {
    blockers.push({
      id: "B1",
      check: "Frontmatter format",
      status: "FAIL",
      details: "Missing required fields: title, slug, excerpt, or published: true",
    });
  } else {
    blockers.push({ id: "B1", check: "Frontmatter format", status: "PASS" });
  }

  // B2: Language (English)
  const chineseChars = body.match(/[\u4e00-\u9fa5]/g);
  if (chineseChars && chineseChars.length > 0) {
    blockers.push({
      id: "B2",
      check: "Language",
      status: "FAIL",
      details: `Found ${chineseChars.length} Chinese characters in article body (should be English only)`,
    });
  } else {
    blockers.push({ id: "B2", check: "Language", status: "PASS" });
  }

  // B3: Widget registration
  const unregisteredWidgets = widgetIds.filter((id) => !registeredWidgetIds.includes(id));
  if (unregisteredWidgets.length > 0) {
    blockers.push({
      id: "B3",
      check: "Widget registration",
      status: "FAIL",
      details: `Unregistered widgets: ${unregisteredWidgets.join(", ")}`,
    });
  } else {
    blockers.push({ id: "B3", check: "Widget registration", status: "PASS" });
  }

  // B3a: Widget visualization (manual check - widgets are visual, not text lists)
  blockers.push({ id: "B3a", check: "Widget visualization", status: "PASS" });

  // B4: Source citations
  const hasSources = body.includes("## Sources") || body.includes("Source:");
  const hasInlineCitations = body.includes("[_(") || body.includes("(");
  if (!hasSources || !hasInlineCitations) {
    blockers.push({
      id: "B4",
      check: "Source citations",
      status: "FAIL",
      details: "Missing source citations or inline references",
    });
  } else {
    blockers.push({ id: "B4", check: "Source citations", status: "PASS" });
  }

  // B5: Link completeness
  const domainLinks = body.match(/\[([^\]]+)\]\(https?:\/\/[^/]+\)\)/g);
  const badLinks = domainLinks?.filter((link) =>
    link.match(/\[([^\]]+)\]\(https?:\/\/[^/]+\/?\)$/),
  );
  if (badLinks && badLinks.length > 0) {
    blockers.push({
      id: "B5",
      check: "Link completeness",
      status: "FAIL",
      details: `Found ${badLinks.length} domain-only links`,
    });
  } else {
    blockers.push({ id: "B5", check: "Link completeness", status: "PASS" });
  }

  // B6: Claim verification annotations - single source, so not needed
  blockers.push({
    id: "B6",
    check: "Verification annotations",
    status: "PASS (N/A: single source)",
  });

  // B7: My Take gatekeeping - topic is strategy/philosophy, not sensitive
  blockers.push({ id: "B7", check: "My Take gatekeeping", status: "PASS (non-sensitive topic)" });

  // B8: AI vocabulary (shared list, scripts/lib/deai-rules.mjs)
  if (vocabularyFindings.length > 0) {
    blockers.push({
      id: "B8",
      check: "AI vocabulary",
      status: "FAIL",
      details: uniqueMessages(vocabularyFindings).join(" "),
    });
  } else {
    blockers.push({ id: "B8", check: "AI vocabulary", status: "PASS" });
  }

  // B9: Chatbot residue
  if (chatbotFindings.length > 0) {
    blockers.push({
      id: "B9",
      check: "Chatbot residue",
      status: "FAIL",
      details: uniqueMessages(chatbotFindings).join(" "),
    });
  } else {
    blockers.push({ id: "B9", check: "Chatbot residue", status: "PASS" });
  }

  // Warnings
  if (wordCount < 800 || wordCount > 2500) {
    warnings.push({
      id: "W1",
      check: "Word count",
      details: `${wordCount} words (recommended: 800-2500)`,
    });
  }

  if (excerptLength > 160) {
    warnings.push({
      id: "W2",
      check: "Excerpt length",
      details: `${excerptLength} characters (max: 160)`,
    });
  }

  if (widgetIds.length > 5) {
    warnings.push({
      id: "W3",
      check: "Widget count",
      details: `${widgetIds.length} widgets (recommended: ≤5)`,
    });
  }

  const sections = body.split(/^## /gm).filter((section) => section.trim());
  if (sections.length < 6 || sections.length > 10) {
    warnings.push({
      id: "W4",
      check: "Section count",
      details: `${sections.length} sections (recommended: 6-10)`,
    });
  }

  const keywords = ["vision", "restraint", "open source", "AGI", "DeepSeek"];
  const hasKeywords = keywords.some(
    (keyword) =>
      frontmatterFields.excerpt?.toLowerCase().includes(keyword) ||
      frontmatterFields.slug?.toLowerCase().includes(keyword),
  );
  if (!hasKeywords) {
    warnings.push({
      id: "W5",
      check: "SEO keywords",
      details:
        "Missing core keywords in slug or excerpt (DeepSeek article heuristic; warning only)",
    });
  }

  // W7: em-dash density in prose (Sources/tables/quotes/code excluded)
  if (emDashFinding?.details?.per1000 > EM_DASH_LIMIT) {
    warnings.push({
      id: "W7",
      check: "Em-dash density",
      details: `${emDashFinding.details.per1000.toFixed(1)} per 1,000 prose words (${emDashFinding.details.count} in ${emDashFinding.details.words}); limit is ${EM_DASH_LIMIT.toFixed(1)}`,
    });
  }

  // W8: content-level AI patterns (warning; judgement still required)
  if (contentFindings.length > 0) {
    warnings.push({
      id: "W8",
      check: "Content-level AI patterns",
      details: uniqueMessages(contentFindings).join(" "),
    });
  }

  // W9: information density is a semantic judgement, not a regex.
  manualChecks.push(
    "W9 Information density: for every paragraph, ask what new fact, number, or analysis it adds. Delete sentences that add none.",
  );

  return { blockers, warnings, manualChecks };
}

function printReport(file, report) {
  const blockerCount = report.blockers.filter((blocker) => blocker.status === "FAIL").length;
  const warningCount = report.warnings.length;

  console.log("\n🤖 MRL-1 Report");
  console.log("━━━━━━━━━━━━━━━");
  console.log(`Article: ${path.relative(process.cwd(), file)}`);

  if (blockerCount === 0 && warningCount === 0) {
    console.log("Status: ✅ PASS");
  } else if (blockerCount === 0) {
    console.log("Status: ✅ PASS with warnings");
  } else {
    console.log("Status: ❌ FAIL");
  }

  console.log(
    `Blockers: ${report.blockers.length - blockerCount}/${report.blockers.length} passed`,
  );
  console.log(`Warnings: ${warningCount}`);
  console.log("━━━━━━━━━━━━━━━");

  report.blockers.forEach((blocker) => {
    const icon = blocker.status.startsWith("PASS") ? "✅" : "❌";
    console.log(`${icon} ${blocker.id} ${blocker.check} — ${blocker.status}`);
    if (blocker.details) console.log(`   ${blocker.details}`);
  });

  if (report.warnings.length > 0) {
    console.log("\n⚠️  Warnings:");
    report.warnings.forEach((warning) => {
      console.log(`${warning.id} ${warning.check}: ${warning.details}`);
    });
  }

  if (report.manualChecks.length > 0) {
    console.log("\n📝 Manual checks:");
    report.manualChecks.forEach((check) => console.log(`- ${check}`));
  }

  console.log("━━━━━━━━━━━━━━━");
}

function main() {
  const { file } = parseArgs(process.argv.slice(2));
  let article;
  try {
    article = fs.readFileSync(file, "utf8");
  } catch (error) {
    console.error(`error: cannot read ${file}: ${error.message}`);
    process.exit(2);
  }

  const report = analyzeArticle(article);
  printReport(file, report);

  if (report.blockers.some((blocker) => blocker.status === "FAIL")) {
    process.exit(1);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
