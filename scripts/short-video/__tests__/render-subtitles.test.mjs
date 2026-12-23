/**
 * Post-render subtitle presence gate (#1782).
 *
 * The 2026-12-06 song cut passed every timeline check while the encoded MP4
 * only showed the first cue. These tests pin the pixel-side rules: sampling
 * two frames per cue inside the cue, normalizing OCR noise, failing an empty
 * crop, and keeping the contest-cut ffprobe contract separate.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bestTextSimilarity,
  evaluateContestShape,
  evaluateRenderSubtitles,
  exitCodeForReport,
  normalizeSubtitleText,
  parseSrt,
  planCueSamples,
  textSimilarity,
  verifyRenderSubtitles,
} from "../lib/render-subtitles.mjs";

const SRT = `1
00:00:02,700 --> 00:00:05,980
夜夜 我都在想

2
00:00:06,500 --> 00:00:09,000
這城市 沒睡

3
00:00:10,500 --> 00:00:13,000
末班车 走了
`;

describe("parseSrt", () => {
  it("reads cue times and keeps multi-line text", () => {
    const cues = parseSrt(`1
00:00:01,000 --> 00:00:02,500
first line
second line

2
00:00:03.000 --> 00:00:04.000
next
`);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toEqual({ start: 1, end: 2.5, text: "first line\nsecond line" });
    expect(cues[1].start).toBe(3);
  });

  it("strips a BOM and inline styling tags", () => {
    const cues = parseSrt("\uFEFF1\n00:00:01,000 --> 00:00:02,000\n<i>hello</i>\n");
    expect(cues[0].text).toBe("hello");
  });

  it("drops malformed blocks and zero-length cues", () => {
    const cues = parseSrt(`1
not a time
text

2
00:00:02,000 --> 00:00:02,000
zero
`);
    expect(cues).toEqual([]);
  });
});

describe("normalizeSubtitleText / textSimilarity", () => {
  it("folds case, width, punctuation and whitespace but keeps CJK", () => {
    expect(normalizeSubtitleText("36Kr  Reported!")).toBe("36krreported");
    expect(normalizeSubtitleText("這城市，沒睡")).toBe("這城市沒睡");
  });

  it("scores identical text as 1 and empty OCR as 0", () => {
    expect(textSimilarity("Shenzhen band", "Shenzhen band")).toBe(1);
    expect(textSimilarity("Shenzhen band", "shenzhen  BAND!")).toBe(1);
    expect(textSimilarity("Shenzhen band", "")).toBe(0);
    expect(textSimilarity("", "anything")).toBe(0);
  });

  it("keeps a near match above the 0.6 gate and a wrong cue below it", () => {
    expect(textSimilarity("Screen off.", "Screen off")).toBeGreaterThanOrEqual(0.6);
    expect(textSimilarity("Screen off.", "The band stays on")).toBeLessThan(0.6);
  });

  it("uses the best OCR line when the band carries unrelated text", () => {
    const result = bestTextSimilarity("Screen off.", "some watermark\nScreen off\nfollow");
    expect(result.similarity).toBe(1);
  });
});

describe("planCueSamples", () => {
  it("samples twice per cue around the midpoint, clamped inside the cue", () => {
    const plan = planCueSamples(parseSrt(SRT));
    expect(plan).toHaveLength(3);
    for (const cue of plan) {
      expect(cue.samples).toHaveLength(2);
      for (const time of cue.samples) {
        expect(time).toBeGreaterThanOrEqual(cue.start);
        expect(time).toBeLessThanOrEqual(cue.end);
      }
    }
    const first = plan[0];
    expect(first.samples[0]).toBeCloseTo((2.7 + 5.98) / 2 - 0.1, 5);
    expect(first.samples[1]).toBeCloseTo((2.7 + 5.98) / 2 + 0.1, 5);
  });

  it("keeps both samples on the midpoint for a sub-margin cue", () => {
    const [cue] = planCueSamples([{ start: 1, end: 1.02, text: "x" }]);
    expect(cue.samples).toEqual([1.01, 1.01]);
  });
});

describe("evaluateRenderSubtitles", () => {
  const plan = planCueSamples(parseSrt(SRT));

  function framesFor(plan) {
    return plan.flatMap((cue) =>
      cue.samples.map((time, sample) => ({
        cueIndex: cue.index,
        sample,
        time,
        path: `/tmp/cue-${cue.index}-${sample}.png`,
      })),
    );
  }

  it("passes only when both samples of every cue carry the cue text", () => {
    const frames = framesFor(plan);
    const ocr = new Map(frames.map((frame) => [frame.path, plan[frame.cueIndex - 1].text]));
    const result = evaluateRenderSubtitles({ plan, frames, ocrByPath: ocr });
    expect(result.ok).toBe(true);
    expect(result.passed).toBe(3);
  });

  it("fails the cue whose crop is empty — the 6.5s / 10.5s symptom", () => {
    const frames = framesFor(plan);
    const ocr = new Map(
      frames.map((frame) => [
        frame.path,
        frame.cueIndex === 1 ? plan[0].text : frame.cueIndex === 2 ? "" : plan[2].text,
      ]),
    );
    const result = evaluateRenderSubtitles({ plan, frames, ocrByPath: ocr });
    expect(result.ok).toBe(false);
    expect(result.cues.map((cue) => cue.ok)).toEqual([true, false, true]);
    expect(result.cues[1].similarity).toBe(0);
  });

  it("fails a cue when either of its two samples is missing", () => {
    const frames = framesFor(plan).filter((frame) => !(frame.cueIndex === 3 && frame.sample === 1));
    const ocr = new Map(frames.map((frame) => [frame.path, plan[frame.cueIndex - 1].text]));
    const result = evaluateRenderSubtitles({ plan, frames, ocrByPath: ocr });
    expect(result.cues[2].ok).toBe(false);
  });

  it("fails a wrong cue even when another cue's text is present", () => {
    const frames = framesFor(plan);
    const ocr = new Map(
      frames.map((frame) => [
        frame.path,
        frame.cueIndex === 2 ? plan[0].text : plan[frame.cueIndex - 1].text,
      ]),
    );
    const result = evaluateRenderSubtitles({ plan, frames, ocrByPath: ocr });
    expect(result.cues[1].ok).toBe(false);
  });

  it("picks the best reading when an enhanced OCR variant is supplied", () => {
    const frames = framesFor(plan);
    const ocr = new Map(
      frames.map((frame) => [
        frame.path,
        frame.cueIndex === 1 ? ["???", plan[0].text] : plan[frame.cueIndex - 1].text,
      ]),
    );
    const result = evaluateRenderSubtitles({ plan, frames, ocrByPath: ocr });
    expect(result.ok).toBe(true);
    expect(result.cues[0].similarity).toBe(1);
  });
});

describe("evaluateContestShape", () => {
  it("accepts 1080x1920, audio and 30–300s", () => {
    expect(
      evaluateContestShape({ width: 1080, height: 1920, duration: 47.1, hasAudio: true }).ok,
    ).toBe(true);
  });

  it("reports every miss instead of stopping at the first", () => {
    const verdict = evaluateContestShape({
      width: 720,
      height: 1280,
      duration: 12,
      hasAudio: false,
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.failures).toHaveLength(3);
    expect(verdict.failures[0]).toContain("720x1280");
  });
});

describe("verifyRenderSubtitles orchestration", () => {
  function tempInputs(srt = SRT) {
    const dir = mkdtempSync(join(tmpdir(), "render-subs-test-"));
    const videoPath = join(dir, "final.mp4");
    const subtitlesPath = join(dir, "subtitles.srt");
    writeFileSync(videoPath, "not a real video");
    writeFileSync(subtitlesPath, srt);
    return { dir, videoPath, subtitlesPath };
  }

  const fakeDeps = (ocrText) => ({
    probeShape: () => ({ width: 1080, height: 1920, duration: 40, hasAudio: true }),
    extractFrames: ({ plan, outDir }) =>
      plan.flatMap((cue) =>
        cue.samples.map((time, sample) => ({
          cueIndex: cue.index,
          sample,
          time,
          path: join(outDir, `cue-${cue.index}-${sample}.png`),
        })),
      ),
    buildSheet: () => null,
    ocrProvider: () => ({
      id: "fake",
      recognize: (paths) => new Map(paths.map((path) => [path, ocrText(path)])),
    }),
  });

  it("passes a render whose every cue is visible", async () => {
    const { videoPath, subtitlesPath, dir } = tempInputs();
    const report = await verifyRenderSubtitles({
      videoPath,
      subtitlesPath,
      outDir: dir,
      deps: fakeDeps((path) => {
        const cue = Number(/cue-(\d+)-/.exec(path)[1]);
        return parseSrt(SRT)[cue - 1].text;
      }),
    });
    expect(report.ok).toBe(true);
    expect(report.passed).toBe(3);
    expect(report.reason).toBeNull();
  });

  it("fails closed when OCR is unavailable", async () => {
    const { videoPath, subtitlesPath, dir } = tempInputs();
    const deps = fakeDeps(() => "");
    deps.ocrProvider = () => null;
    const report = await verifyRenderSubtitles({
      videoPath,
      subtitlesPath,
      outDir: dir,
      deps,
    });
    expect(report.ok).toBe(false);
    expect(report.reason).toBe("ocr-unavailable");
  });

  it("fails with no-cues when the subtitle file has no dialogue", async () => {
    const { videoPath, subtitlesPath, dir } = tempInputs("no cues here\n");
    const report = await verifyRenderSubtitles({
      videoPath,
      subtitlesPath,
      outDir: dir,
      deps: fakeDeps(() => ""),
    });
    expect(report.ok).toBe(false);
    expect(report.reason).toBe("no-cues");
  });

  it("retries only failed frames with enhanced OCR candidates", async () => {
    const { videoPath, subtitlesPath, dir } = tempInputs();
    const deps = fakeDeps((path) => {
      const cue = Number(/cue-(\d+)-/.exec(path)[1]);
      return parseSrt(SRT)[cue - 1].text;
    });
    const isFailedPath = (path) => /cue-2-1\.png$/.test(path);
    deps.ocrProvider = () => ({
      id: "fake-enhanced",
      recognize: (paths) =>
        new Map(
          paths.map((path) => [
            path,
            isFailedPath(path)
              ? "???"
              : parseSrt(SRT)[Number(/cue-(\d+)-/.exec(path)[1]) - 1].text,
          ]),
        ),
      recognizeCandidates: (paths) => {
        expect(paths).toHaveLength(1);
        expect(isFailedPath(paths[0])).toBe(true);
        return new Map([[paths[0], ["??", parseSrt(SRT)[1].text]]]);
      },
    });
    const report = await verifyRenderSubtitles({
      videoPath,
      subtitlesPath,
      outDir: dir,
      deps,
    });
    expect(report.ok).toBe(true);
    expect(report.passed).toBe(3);
  });

  it("keeps subtitle failures distinct from contest-shape failures", async () => {
    const { videoPath, subtitlesPath, dir } = tempInputs();
    const deps = fakeDeps((path) => {
      const cue = Number(/cue-(\d+)-/.exec(path)[1]);
      return parseSrt(SRT)[cue - 1].text;
    });
    deps.probeShape = () => ({ width: 1080, height: 1920, duration: 12, hasAudio: true });
    const report = await verifyRenderSubtitles({
      videoPath,
      subtitlesPath,
      outDir: dir,
      contestCut: true,
      deps,
    });
    expect(report.ok).toBe(false);
    expect(report.reason).toBe("contest-shape");
    expect(report.passed).toBe(3);
  });
});

describe("exitCodeForReport", () => {
  it("maps a pass to 0 and a pixel/contest gate failure to 1", () => {
    expect(exitCodeForReport({ ok: true, reason: null })).toBe(0);
    expect(exitCodeForReport({ ok: false, reason: "cue-mismatch" })).toBe(1);
    expect(exitCodeForReport({ ok: false, reason: "contest-shape" })).toBe(1);
    expect(exitCodeForReport({ ok: false, reason: "no-cues" })).toBe(1);
  });

  it("maps missing OCR to 2 (cannot run), not a gate failure", () => {
    expect(exitCodeForReport({ ok: false, reason: "ocr-unavailable" })).toBe(2);
  });
});
