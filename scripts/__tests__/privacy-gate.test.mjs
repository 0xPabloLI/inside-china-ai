import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  collectTrackedEntries,
  loadGateConfig,
  scanText,
  sha256Hex,
  validateEntries,
  validateEntry,
} from "../privacy-gate.mjs";

const repoRoot = process.cwd();

describe("privacy gate", () => {
  const cfg = loadGateConfig(repoRoot);

  it("blocks known private paths (fixtures, voice samples, avatar dirs, .local)", () => {
    const findings = validateEntry(
      { path: "scripts/short-video/assets/dh-fixtures/portrait-face.jpg", buf: Buffer.from("x") },
      cfg,
    );
    expect(findings.some((f) => f.code === "blocked-path")).toBe(true);

    const voice = validateEntry(
      { path: "scripts/short-video/assets/voice-samples/raw_15s.wav", buf: Buffer.from("x") },
      cfg,
    );
    expect(voice.some((f) => f.code === "blocked-path")).toBe(true);

    const voiceLink = validateEntry(
      { path: "scripts/short-video/voice-samples", buf: Buffer.from("x") },
      cfg,
    );
    expect(voiceLink.some((f) => f.code === "blocked-path")).toBe(true);

    const avatar = validateEntry(
      {
        path: "scripts/short-video/content/demo/assets/avatar/portrait.jpg",
        buf: Buffer.from("x"),
      },
      cfg,
    );
    expect(avatar.some((f) => f.code === "blocked-path")).toBe(true);

    const localEnv = validateEntry({ path: "scripts/foo.local", buf: Buffer.from("x") }, cfg);
    expect(localEnv.some((f) => f.code === "blocked-path")).toBe(true);
  });

  it("blocks a known private blob hash even when renamed", () => {
    const buf = Buffer.from("renamed private bytes");
    const testCfg = { ...cfg, blockedSha256Set: new Set([sha256Hex(buf)]) };
    const findings = validateEntry({ path: "docs/innocent.txt", buf }, testCfg);
    expect(findings.some((f) => f.code === "blocked-hash")).toBe(true);
  });

  it("requires media to be allowlisted with matching sha256", () => {
    const unknown = validateEntry(
      { path: "scripts/short-video/assets/new-photo.jpg", buf: Buffer.from("x") },
      cfg,
    );
    expect(unknown.some((f) => f.code === "unreviewed-media")).toBe(true);

    const fixture = "scripts/short-video/assets/test-fixtures/public-face-240x308.jpg";
    const bytes = readFileSync(join(repoRoot, fixture));
    expect(validateEntry({ path: fixture, buf: bytes }, cfg)).toEqual([]);

    const tampered = validateEntry({ path: fixture, buf: Buffer.from("different") }, cfg);
    expect(tampered.some((f) => f.code === "modified-media")).toBe(true);
  });

  it("detects phones, emails, local paths and labeled names in text", () => {
    const phone = ["138", "0013", "8000"].join("");
    const email = ["alice", "@", "example.com"].join("");
    const localPath = ["", "Users", "alice", "private"].join("/");
    const nameLine = ["联系人", "：", "张三"].join("");
    const text = `phone ${phone}\nmail ${email}\npath ${localPath}\n${nameLine}\n`;
    const findings = scanText("notes.md", text, new Set());
    const codes = new Set(findings.map((f) => f.code));
    expect(codes.has("pii-cn_mobile")).toBe(true);
    expect(codes.has("pii-email")).toBe(true);
    expect(codes.has("pii-local_path")).toBe(true);
    expect(codes.has("pii-name_label")).toBe(true);
  });

  it("reports no findings for public allowlisted safe text", () => {
    const findings = scanText("notes.md", "hello world\nno personal data here\n", new Set());
    expect(findings).toEqual([]);
  });

  it("current tracked tree passes the full scan", () => {
    const entries = collectTrackedEntries(repoRoot);
    expect(entries.length).toBeGreaterThan(0);
    expect(validateEntries(entries, cfg)).toEqual([]);
  }, 60000);
});
