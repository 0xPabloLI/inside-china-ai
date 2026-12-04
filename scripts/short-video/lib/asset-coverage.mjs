/**
 * Catalog coverage report (#1696 Phase 3).
 *
 * Phase 0 audited the company folders by hand; Phase 2C made the vertical pool
 * write `orientation` / `on_screen_language` / `vertical_native` on every
 * harvested clip. This module answers the next question at library level: how
 * much of the catalog is vertical, how much still carries Chinese on-screen
 * text, and which companies or content packs are horizontal-only. It is a
 * report, not a gate — a horizontal-only pack is a fact, and the next sourcing
 * round decides what to do about it.
 *
 * The catalog is the input on purpose. `assets/company/*` files without a
 * catalog entry are invisible here, and that is the backlog the report exposes
 * (`entries without declared fields`), not something to infer from filenames.
 */

const VERTICAL = "vertical";
const HORIZONTAL = "horizontal";
const SQUARE = "square";
const UNKNOWN = "unknown";

const ORIENTATIONS = [VERTICAL, HORIZONTAL, SQUARE, UNKNOWN];

const DECLARED_FIELDS = ["orientation", "on_screen_language", "vertical_native"];

function positiveNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Orientation from the declared field, falling back to width/height.
 *
 * The 1.1 threshold matches the Phase 0 audit: anything within 10% of square is
 * called square rather than pretending a 1.05:1 crop is portrait.
 *
 * @param {object} entry catalog entry
 * @returns {"vertical"|"horizontal"|"square"|"unknown"}
 */
export function orientationOf(entry) {
  if (ORIENTATIONS.includes(entry?.orientation) && entry.orientation !== UNKNOWN) {
    return entry.orientation;
  }
  const width = positiveNumber(entry?.width);
  const height = positiveNumber(entry?.height);
  if (!width || !height) return UNKNOWN;
  const ratio = width / height;
  if (ratio >= 1.1) return HORIZONTAL;
  if (ratio <= 1 / 1.1) return VERTICAL;
  return SQUARE;
}

/**
 * Group a catalog path by the unit a producer thinks in: a company, a content
 * pack, or a shared asset folder.
 *
 * The vertical pool (`assets/vertical/<entity>/`) and the company library
 * (`assets/company/<entity>/`) are the same company to a reader, so both fold
 * into `company:<entity>`; splitting them would double every company row.
 *
 * @param {string} file
 * @returns {{id: string, kind: "company"|"content"|"assets"|"other"}}
 */
export function groupOf(file) {
  const path = typeof file === "string" ? file.replace(/^\.\//, "") : "";
  let match = path.match(/^assets\/company\/([^/]+)\//);
  if (match) return { id: `company:${match[1]}`, kind: "company" };
  match = path.match(/^assets\/vertical\/([^/]+)\//);
  if (match) return { id: `company:${match[1]}`, kind: "company" };
  match = path.match(/^content\/([^/]+)\//);
  if (match) return { id: `content:${match[1]}`, kind: "content" };
  match = path.match(/^assets\/([^/]+)\//);
  if (match) return { id: `assets:${match[1]}`, kind: "assets" };
  return { id: "other", kind: "other" };
}

function emptyOrientation() {
  return { vertical: 0, horizontal: 0, square: 0, unknown: 0 };
}

function emptyRow() {
  return {
    total: 0,
    orientation: emptyOrientation(),
    nativeVertical: 0,
    chineseText: 0,
    missingFields: 0,
  };
}

/**
 * Summarize catalog entries.
 *
 * `chineseText` counts `on_screen_language` zh + mixed. `source_language: zh`
 * is deliberately not counted: a Chinese article can carry an English chart,
 * and the question here is what the pixels say.
 *
 * @param {Array<object>} entries
 * @returns {object}
 */
export function summarizeCatalog(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const summary = {
    total: list.length,
    orientation: emptyOrientation(),
    nativeVertical: 0,
    chineseText: 0,
    fieldCoverage: Object.fromEntries(DECLARED_FIELDS.map((field) => [field, 0])),
    horizontalOnlyGroups: [],
    groups: [],
    backlog: [],
  };
  const groups = new Map();

  for (const entry of list) {
    const file = typeof entry?.file === "string" ? entry.file : "<missing>";
    const orientation = orientationOf(entry);
    const group = groupOf(entry?.file);
    if (!groups.has(group.id)) {
      groups.set(group.id, {
        id: group.id,
        kind: group.kind,
        ...emptyRow(),
        files: [],
      });
    }
    const row = groups.get(group.id);
    row.total += 1;
    row.orientation[orientation] += 1;
    summary.orientation[orientation] += 1;

    const native = entry?.vertical_native === true;
    if (native) {
      row.nativeVertical += 1;
      summary.nativeVertical += 1;
    }

    const chinese = entry?.on_screen_language === "zh" || entry?.on_screen_language === "mixed";
    if (chinese) {
      row.chineseText += 1;
      summary.chineseText += 1;
    }

    const missing = DECLARED_FIELDS.filter((field) => entry?.[field] === undefined);
    for (const field of DECLARED_FIELDS) {
      if (entry?.[field] !== undefined) summary.fieldCoverage[field] += 1;
    }
    if (missing.length > 0) {
      row.missingFields += 1;
      summary.backlog.push({ file, missing });
    }

    row.files.push(file);
  }

  summary.groups = [...groups.values()]
    .map(({ files, ...row }) => ({
      ...row,
      horizontalOnly: row.orientation.horizontal > 0 && row.orientation.vertical === 0,
    }))
    .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
  summary.horizontalOnlyGroups = summary.groups
    .filter((group) => group.horizontalOnly)
    .map((group) => group.id);

  return summary;
}

function orientationLine(orientation) {
  return ORIENTATIONS.map((key) => `${key} ${orientation[key]}`).join(" · ");
}

function groupLine(group) {
  const entries = `${group.total} ${group.total === 1 ? "entry" : "entries"}`;
  return [
    `  ${group.id.padEnd(28)} ${entries.padStart(10)}`,
    orientationLine(group.orientation),
    `native ${group.nativeVertical}`,
    `zh ${group.chineseText}`,
    `horizontal-only ${group.horizontalOnly ? "yes" : "no"}`,
  ].join(" · ");
}

/**
 * Human-readable report. The caller adds the catalog path; keeping the module
 * free of that detail lets tests and the RAG index share the summary.
 *
 * @param {ReturnType<typeof summarizeCatalog>} summary
 * @returns {string[]}
 */
export function formatCoverage(summary) {
  const lines = [];
  lines.push(
    `Asset coverage — ${summary.total} entries · orientation: ${orientationLine(summary.orientation)}`,
  );
  lines.push(
    `  native vertical ${summary.nativeVertical} · on-screen Chinese ${summary.chineseText} · horizontal-only groups ${summary.horizontalOnlyGroups.length}`,
  );
  lines.push(
    `  declared fields: ${DECLARED_FIELDS.map((field) => `${field} ${summary.fieldCoverage[field]}/${summary.total}`).join(" · ")}`,
  );

  const companies = summary.groups.filter((group) => group.kind === "company");
  const contents = summary.groups.filter((group) => group.kind === "content");
  const rest = summary.groups.filter(
    (group) => group.kind !== "company" && group.kind !== "content",
  );

  if (companies.length > 0) {
    lines.push("", "Companies");
    for (const group of companies) lines.push(groupLine(group));
  }
  if (contents.length > 0) {
    lines.push("", "Content packs");
    for (const group of contents) lines.push(groupLine(group));
  }
  if (rest.length > 0) {
    lines.push("", "Shared asset folders");
    for (const group of rest) lines.push(groupLine(group));
  }

  if (summary.horizontalOnlyGroups.length > 0) {
    lines.push("", `Horizontal-only: ${summary.horizontalOnlyGroups.join(", ")}`);
  }
  if (summary.backlog.length > 0) {
    lines.push(
      "",
      `Backfill backlog: ${summary.backlog.length} entries lack one or more fields — run with --json for the file list.`,
    );
  }
  return lines;
}
