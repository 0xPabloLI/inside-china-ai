/**
 * Audio staging isolation (#1714).
 *
 * Every content pack names its TTS files `scene-1.wav` … `scene-N.wav`. The
 * render door used to copy them flat into `remotion/public/audio/` and delete
 * that whole directory afterwards, so two renders sharing a checkout overwrote
 * each other's narration: the later copy won, and the earlier render shipped
 * another pack's voice. This suite pins the replacement contract — one private
 * namespace per render, cleanup scoped to that namespace.
 *
 * Real files in a temp dir, no fs mocks: the failure was a filesystem race, and
 * a mocked copyFileSync would reproduce the assumption instead of the race.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { cleanupAudioStaging, stageAudioFiles } from "../lib/render-remotion.mjs";
import { audioStagingPrefix, isAudioStagingNamespace } from "../lib/audio-staging.mjs";

let root;
let publicAudioDir;

function writeWav(pack, filename, body) {
  const dir = join(root, pack, "audio");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, filename);
  writeFileSync(path, body);
  return path;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "audio-staging-"));
  publicAudioDir = join(root, "remotion", "public", "audio");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("stageAudioFiles — per-render namespace", () => {
  it("gives two interleaved renders different paths and keeps both payloads intact", () => {
    const alphaPath = writeWav("alpha", "scene-1.wav", "ALPHA-VOICE");
    const betaPath = writeWav("beta", "scene-1.wav", "BETA-VOICE");

    const alpha = stageAudioFiles({
      audioPaths: [alphaPath],
      publicAudioDir,
      pipelineId: "alpha",
    });
    // Beta stages *while* alpha's render is still in flight: the exact race
    // that used to overwrite the flat basename.
    const beta = stageAudioFiles({ audioPaths: [betaPath], publicAudioDir, pipelineId: "beta" });

    expect(alpha.relPaths[0]).not.toBe(beta.relPaths[0]);
    expect(alpha.relPaths[0]).toMatch(/^audio\/alpha-[A-Za-z0-9]+\/scene-1\.wav$/);
    expect(beta.relPaths[0]).toMatch(/^audio\/beta-[A-Za-z0-9]+\/scene-1\.wav$/);

    expect(
      readFileSync(join(publicAudioDir, alpha.relPaths[0].replace(/^audio\//, ""))).toString(),
    ).toBe("ALPHA-VOICE");
    expect(
      readFileSync(join(publicAudioDir, beta.relPaths[0].replace(/^audio\//, ""))).toString(),
    ).toBe("BETA-VOICE");
  });

  it("strips a file:// scheme without changing the staged basename", () => {
    const path = writeWav("alpha", "scene-2.wav", "VOICE");
    const staged = stageAudioFiles({
      audioPaths: [`file://${path}`],
      publicAudioDir,
      pipelineId: "alpha",
    });

    expect(staged.relPaths[0]).toMatch(/scene-2\.wav$/);
    expect(
      readFileSync(join(publicAudioDir, staged.relPaths[0].replace(/^audio\//, ""))).toString(),
    ).toBe("VOICE");
  });

  it("keeps namespaces unique when the same pipeline renders twice", () => {
    const path = writeWav("alpha", "scene-1.wav", "VOICE");
    const first = stageAudioFiles({ audioPaths: [path], publicAudioDir, pipelineId: "alpha" });
    const second = stageAudioFiles({ audioPaths: [path], publicAudioDir, pipelineId: "alpha" });

    expect(first.relPaths[0]).not.toBe(second.relPaths[0]);
    expect(first.dir).not.toBe(second.dir);
  });

  it("sweeps stale namespaces for the same pack but keeps the newest", () => {
    mkdirSync(publicAudioDir, { recursive: true });
    const stale = join(publicAudioDir, `${audioStagingPrefix("alpha")}STALE1`);
    const recent = join(publicAudioDir, `${audioStagingPrefix("alpha")}RECENT`);
    mkdirSync(stale, { recursive: true });
    mkdirSync(recent, { recursive: true });
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    utimesSync(stale, twoHoursAgo, twoHoursAgo);

    const path = writeWav("alpha", "scene-1.wav", "VOICE");
    stageAudioFiles({ audioPaths: [path], publicAudioDir, pipelineId: "alpha" });

    expect(existsSync(stale)).toBe(false);
    expect(existsSync(recent)).toBe(true);
  });

  it("does not let a sibling slug's namespaces match the prefix", () => {
    const prefix = audioStagingPrefix("deepseek");
    expect(isAudioStagingNamespace("deepseek-AbC123", prefix)).toBe(true);
    expect(isAudioStagingNamespace("deepseek-huawei-cluster-AbC123", prefix)).toBe(false);
  });

  it("removes its partial namespace when a later input is missing", () => {
    const first = writeWav("alpha", "scene-1.wav", "VOICE");
    const missing = join(root, "alpha", "audio", "scene-2.wav");

    expect(() =>
      stageAudioFiles({ audioPaths: [first, missing], publicAudioDir, pipelineId: "alpha" }),
    ).toThrow();

    expect(existsSync(publicAudioDir)).toBe(true);
    expect(readdirSync(publicAudioDir)).toEqual([]);
  });
});

describe("cleanupAudioStaging — scoped deletion", () => {
  it("removes only its own namespace and leaves a concurrent render's audio alone", () => {
    const alphaPath = writeWav("alpha", "scene-1.wav", "ALPHA-VOICE");
    const betaPath = writeWav("beta", "scene-1.wav", "BETA-VOICE");
    const alpha = stageAudioFiles({ audioPaths: [alphaPath], publicAudioDir, pipelineId: "alpha" });
    const beta = stageAudioFiles({ audioPaths: [betaPath], publicAudioDir, pipelineId: "beta" });

    cleanupAudioStaging(alpha);

    expect(existsSync(alpha.dir)).toBe(false);
    expect(existsSync(beta.dir)).toBe(true);
    expect(
      readFileSync(join(publicAudioDir, beta.relPaths[0].replace(/^audio\//, ""))).toString(),
    ).toBe("BETA-VOICE");
  });

  it("drops the parent directory once the last namespace is gone", () => {
    const path = writeWav("alpha", "scene-1.wav", "VOICE");
    const staged = stageAudioFiles({ audioPaths: [path], publicAudioDir, pipelineId: "alpha" });

    cleanupAudioStaging(staged);

    expect(existsSync(publicAudioDir)).toBe(false);
  });

  it("leaves the shared parent in place while another namespace remains", () => {
    const a = writeWav("alpha", "scene-1.wav", "A");
    const b = writeWav("beta", "scene-1.wav", "B");
    const alpha = stageAudioFiles({ audioPaths: [a], publicAudioDir, pipelineId: "alpha" });
    stageAudioFiles({ audioPaths: [b], publicAudioDir, pipelineId: "beta" });

    cleanupAudioStaging(alpha);

    expect(existsSync(publicAudioDir)).toBe(true);
  });
});
