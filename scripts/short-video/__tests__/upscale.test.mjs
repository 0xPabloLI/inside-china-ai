/**
 * Tests for lib/upscale.mjs — Real-ESRGAN super-resolution integration.
 *
 * TDD: Tests written first (red), implementation second (green).
 *
 * These are interface/contract tests with mocked child_process — they verify
 * the functions exist, accept the right arguments, handle edge cases,
 * and degrade gracefully when Real-ESRGAN is unavailable.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock fs and child_process at module level
vi.mock("fs", () => ({
  existsSync: vi.fn(() => true),
  mkdirSync: vi.fn(),
  rmSync: vi.fn(),
  // The module's CLI guard resolves argv[1] with realpathSync (#1399); the mock
  // must expose it or the import itself throws before any test runs.
  realpathSync: vi.fn((p) => p),
}));

vi.mock("child_process", () => ({
  execSync: vi.fn(() => ""),
  execFileSync: vi.fn(() => ""),
  spawnSync: vi.fn(() => ({ status: 0, stdout: "", stderr: "" })),
}));

// Import after mocks are set up
import { existsSync } from "fs";
import { execFileSync, spawnSync } from "child_process";

import {
  checkResolution,
  upscaleVideo,
  upscaleImage,
  autoUpscaleIfNeeded,
  REALESRGAN_PATH,
  FFPROBE_PATH,
  FFMPEG_PATH,
} from "../lib/upscale.mjs";

// ─── checkResolution ───

describe("checkResolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    existsSync.mockReturnValue(true);
    execFileSync.mockReturnValue("");
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // Scenario #8: file doesn't exist
  it("returns needsUpscale=false when file doesn't exist", () => {
    existsSync.mockReturnValue(false);
    const result = checkResolution("/nonexistent/video.mp4");
    expect(result.needsUpscale).toBe(false);
    expect(result.width).toBe(0);
    expect(result.height).toBe(0);
  });

  // Scenario #10: ffprobe output parse failure
  it("returns needsUpscale=false when ffprobe fails", () => {
    execFileSync.mockImplementation(() => {
      throw new Error("ffprobe not found");
    });
    const result = checkResolution("/fake/video.mp4");
    expect(result.needsUpscale).toBe(false);
    expect(result.width).toBe(0);
    expect(result.height).toBe(0);
  });

  // #1003: catalog paths are untrusted strings — argv, not a shell line
  it("passes the file path as a single ffprobe argument", () => {
    execFileSync.mockReturnValue("640x360");
    const filePath = '/fake/a"$(touch /tmp/pwned)".mp4';
    checkResolution(filePath);

    const [, argv] = execFileSync.mock.calls[0];
    expect(argv.at(-1)).toBe(filePath);
    expect(argv.filter((arg) => arg.includes("pwned"))).toHaveLength(1);
  });

  // Scenario #1: video 480x854 (portrait, width<720) → needsUpscale=true
  it("detects 480x854 video needs upscale", () => {
    execFileSync.mockReturnValue("480x854");
    const result = checkResolution("/fake/video.mp4");
    expect(result.width).toBe(480);
    expect(result.height).toBe(854);
    expect(result.needsUpscale).toBe(true);
    expect(result.isVideo).toBe(true);
  });

  // Scenario #2: video 720x1280 → needsUpscale=false
  it("detects 720x1280 video does not need upscale", () => {
    execFileSync.mockReturnValue("720x1280");
    const result = checkResolution("/fake/video.mp4");
    expect(result.needsUpscale).toBe(false);
  });

  // Scenario #3: video 1080x1920 → needsUpscale=false
  it("detects 1080x1920 video does not need upscale", () => {
    execFileSync.mockReturnValue("1080x1920");
    const result = checkResolution("/fake/video.mp4");
    expect(result.needsUpscale).toBe(false);
  });

  // Scenario #4: image 640x1138 → needsUpscale=true, isVideo=false
  it("detects 640x1138 image needs upscale", () => {
    execFileSync.mockReturnValue("640x1138");
    const result = checkResolution("/fake/image.jpg");
    expect(result.needsUpscale).toBe(true);
    expect(result.isVideo).toBe(false);
  });

  // Scenario #9: unsupported format (.gif)
  it("returns needsUpscale=false for unsupported format .gif", () => {
    execFileSync.mockReturnValue("480x854");
    const result = checkResolution("/fake/animation.gif");
    expect(result.needsUpscale).toBe(false);
  });

  // Scenario #9: unsupported format (.webm)
  it("returns needsUpscale=false for unsupported format .webm", () => {
    execFileSync.mockReturnValue("480x854");
    const result = checkResolution("/fake/video.webm");
    expect(result.needsUpscale).toBe(false);
  });

  // Also test width=HEIGHT\nheight= format
  it("parses width=NNN height=NNN format from ffprobe", () => {
    execFileSync.mockReturnValue("width=480\nheight=854\n");
    const result = checkResolution("/fake/video.mp4");
    expect(result.width).toBe(480);
    expect(result.height).toBe(854);
    expect(result.needsUpscale).toBe(true);
  });
});

// ─── upscaleVideo ───

describe("upscaleVideo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    existsSync.mockReturnValue(true);
    spawnSync.mockReturnValue({ status: 0, stdout: "", stderr: "" });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // Scenario #6: Real-ESRGAN binary doesn't exist
  it("returns failure when Real-ESRGAN binary doesn't exist", () => {
    existsSync.mockReturnValue(false);
    const result = upscaleVideo("/fake/input.mp4", "/fake/output.mp4");
    expect(result.success).toBe(false);
    expect(result.error).toContain("not found");
  });

  // Scenario #7: Real-ESRGAN execution fails (Step 2 fails)
  it("returns failure when Real-ESRGAN frame processing fails", () => {
    let callCount = 0;
    spawnSync.mockImplementation(() => {
      callCount++;
      // Step 0: ffprobe fps → stdout "25/1", status 0
      if (callCount === 1) return { status: 0, stdout: "25/1", stderr: "" };
      // Step 1: ffmpeg extract frames → status 0
      if (callCount === 2) return { status: 0, stdout: "", stderr: "" };
      // Step 2: Real-ESRGAN fails → status 1, stderr "GPU error"
      return { status: 1, stdout: "", stderr: "GPU error" };
    });
    const result = upscaleVideo("/fake/input.mp4", "/fake/output.mp4");
    expect(result.success).toBe(false);
    expect(result.error).toContain("GPU error");
  });

  // Scenario #1: successful video upscale via 3-step pipeline
  it("returns success on valid video upscale", () => {
    let callCount = 0;
    spawnSync.mockImplementation(() => {
      callCount++;
      // Step 0: ffprobe fps → stdout "25/1"
      if (callCount === 1) return { status: 0, stdout: "25/1", stderr: "" };
      // Steps 1-3: all succeed
      return { status: 0, stdout: "", stderr: "" };
    });
    const result = upscaleVideo("/fake/input.mp4", "/fake/output.mp4");
    expect(result.success).toBe(true);
    expect(result.path).toBe("/fake/output.mp4");
  });

  // Verify 3-step pipeline: Step 1 = ffmpeg extract frames
  it("Step 1: extracts frames with ffmpeg image2", () => {
    let callCount = 0;
    spawnSync.mockImplementation(() => {
      callCount++;
      if (callCount === 1) return { status: 0, stdout: "25/1", stderr: "" };
      return { status: 0, stdout: "", stderr: "" };
    });
    upscaleVideo("/fake/input.mp4", "/fake/output.mp4");
    // spawnSync.mock.calls[1] = Step 1 (ffmpeg extract)
    // [0] = bin path, [1] = args array
    const extractArgs = spawnSync.mock.calls[1]?.[1];
    expect(extractArgs).toContain("image2");
    expect(extractArgs).toContain("/fake/input.mp4");
  });

  // Verify Step 2: Real-ESRGAN processes frame directory
  it("Step 2: uses realesr-animevideov3 on extracted frames", () => {
    let callCount = 0;
    spawnSync.mockImplementation(() => {
      callCount++;
      if (callCount === 1) return { status: 0, stdout: "25/1", stderr: "" };
      return { status: 0, stdout: "", stderr: "" };
    });
    upscaleVideo("/fake/input.mp4", "/fake/output.mp4");
    // spawnSync.mock.calls[2] = Step 2 (Real-ESRGAN)
    const realesrganArgs = spawnSync.mock.calls[2]?.[1];
    expect(realesrganArgs).toContain("realesr-animevideov3");
    expect(realesrganArgs).toContain("2"); // -s 2
  });

  // Verify Step 3: ffmpeg reassembles with original framerate + audio
  it("Step 3: reassembles with original framerate and preserves audio", () => {
    let callCount = 0;
    spawnSync.mockImplementation(() => {
      callCount++;
      if (callCount === 1) return { status: 0, stdout: "25/1", stderr: "" };
      return { status: 0, stdout: "", stderr: "" };
    });
    upscaleVideo("/fake/input.mp4", "/fake/output.mp4");
    // spawnSync.mock.calls[3] = Step 3 (ffmpeg reassemble)
    const reassembleArgs = spawnSync.mock.calls[3]?.[1];
    expect(reassembleArgs).toContain("-framerate");
    expect(reassembleArgs).toContain("25/1");
    expect(reassembleArgs).toContain("0:v");
    expect(reassembleArgs).toContain("1:a?");
    expect(reassembleArgs).toContain("copy");
    // Original input must appear as second -i (audio source)
    expect(reassembleArgs).toContain("/fake/input.mp4");
  });
});

// ─── upscaleImage ───

describe("upscaleImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    existsSync.mockReturnValue(true);
    execFileSync.mockReturnValue("");
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // Scenario #6: binary doesn't exist
  it("returns failure when Real-ESRGAN binary doesn't exist", () => {
    existsSync.mockReturnValue(false);
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    expect(result.success).toBe(false);
    expect(result.error).toContain("not found");
  });

  // Scenario #4: successful image upscale
  it("returns success on valid image upscale", () => {
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    expect(result.success).toBe(true);
    expect(result.path).toBe("/fake/output.jpg");
  });

  // Verify correct model is used for image
  it("uses realesrgan-x4plus model for image", () => {
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    const calledArgs = execFileSync.mock.calls[0]?.[1];
    expect(calledArgs).toContain("realesrgan-x4plus");
  });

  // 2026-10-13 media-gate incident: Real-ESRGAN chooses the container from the
  // input's channel count, so an RGBA source lands at "-tmp.jpg.png" and the
  // requested "-tmp.jpg" never exists. The scale step must read what was written.
  it("resolves the .png Real-ESRGAN writes when the source has an alpha channel", () => {
    existsSync.mockImplementation((p) => !String(p).endsWith("-tmp.jpg"));
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    expect(result.success).toBe(true);
    expect(result.path).toBe("/fake/output.jpg");
    expect(execFileSync.mock.calls[1]?.[1]).toContain("/fake/output-tmp.jpg.png");
  });

  // No output from Real-ESRGAN → failure, not a success carrying a phantom path.
  it("fails when Real-ESRGAN writes no output at all", () => {
    existsSync.mockImplementation((p) => !String(p).includes("-tmp"));
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    expect(result.success).toBe(false);
    expect(result.error).toContain("no output");
    expect(result.path).toBeUndefined();
  });

  // Degrade path: scale fails but the Real-ESRGAN file is really there.
  it("degrades to the real Real-ESRGAN output when the ffmpeg scale fails", () => {
    existsSync.mockImplementation((p) => !String(p).endsWith("-tmp.jpg"));
    execFileSync.mockReturnValueOnce("").mockImplementationOnce(() => {
      throw new Error("ffmpeg scale failed");
    });
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    expect(result.success).toBe(true);
    expect(result.path).toBe("/fake/output-tmp.jpg.png");
  });

  // The incident itself: never report success with a path that does not exist.
  it("never returns success with a path that does not exist", () => {
    existsSync
      .mockReturnValueOnce(true) // Real-ESRGAN binary present
      .mockReturnValueOnce(true) // tmpOutput present before scaling
      .mockReturnValueOnce(false); // gone by the time the scale step failed
    execFileSync.mockReturnValueOnce("").mockImplementationOnce(() => {
      throw new Error("ffmpeg scale failed");
    });
    const result = upscaleImage("/fake/input.jpg", "/fake/output.jpg");
    expect(result.success).toBe(false);
    expect(result.path).toBeUndefined();
  });
});

// ─── autoUpscaleIfNeeded ───

describe("autoUpscaleIfNeeded", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    existsSync.mockReset().mockReturnValue(true);
    execFileSync.mockReset().mockReturnValue("");
    execFileSync.mockReset().mockReturnValue("");
    spawnSync.mockReset().mockReturnValue({ status: 0, stdout: "", stderr: "" });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // Scenario #2: 720x1280 video → no upscale
  it("returns upscaled=false for 720p video", () => {
    execFileSync.mockReturnValue("720x1280");
    const result = autoUpscaleIfNeeded("/fake/video.mp4");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/fake/video.mp4");
  });

  // Scenario #3: 1080x1920 video → no upscale
  it("returns upscaled=false for 1080p video", () => {
    execFileSync.mockReturnValue("1080x1920");
    const result = autoUpscaleIfNeeded("/fake/video.mp4");
    expect(result.upscaled).toBe(false);
  });

  // Scenario #5: 720x1280 image → no upscale
  it("returns upscaled=false for 720p image", () => {
    execFileSync.mockReturnValue("720x1280");
    const result = autoUpscaleIfNeeded("/fake/image.jpg");
    expect(result.upscaled).toBe(false);
  });

  // Scenario #8: file doesn't exist
  it("returns upscaled=false for non-existent file", () => {
    existsSync.mockReturnValue(false);
    const result = autoUpscaleIfNeeded("/nonexistent/file.mp4");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/nonexistent/file.mp4");
  });

  // Scenario #6: binary doesn't exist → degrade
  it("returns upscaled=false when Real-ESRGAN binary doesn't exist", () => {
    // existsSync: true for input file, false for binary
    existsSync.mockImplementation((path) => {
      return !String(path).includes("realesrgan-ncnn-vulkan");
    });
    execFileSync.mockReturnValue("480x854");
    const result = autoUpscaleIfNeeded("/fake/video.mp4");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/fake/video.mp4");
  });

  // Scenario #1: 480x854 video → upscale, returns new path
  it("returns upscaled=true with new path for 480p video", () => {
    execFileSync.mockReturnValue("480x854");
    const result = autoUpscaleIfNeeded("/fake/video.mp4");
    expect(result.upscaled).toBe(true);
    expect(result.path).toContain("-upscaled.");
  });

  // Scenario #9: unsupported format
  it("returns upscaled=false for .gif file", () => {
    execFileSync.mockReturnValue("480x854");
    const result = autoUpscaleIfNeeded("/fake/animation.gif");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/fake/animation.gif");
  });

  // Scenario #7: Real-ESRGAN fails → return original path
  it("returns upscaled=false with original path when upscale fails", () => {
    // checkResolution uses execFileSync → returns resolution
    execFileSync.mockReturnValue("480x854");
    // upscaleVideo uses spawnSync → all calls fail
    spawnSync.mockReturnValue({ status: 1, stdout: "", stderr: "GPU error" });
    const result = autoUpscaleIfNeeded("/fake/video.mp4");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/fake/video.mp4");
  });
});

// ─── Constants ───

describe("constants", () => {
  it("REALESRGAN_PATH points to ~/.local/realesrgan/", () => {
    expect(REALESRGAN_PATH).toContain("realesrgan-ncnn-vulkan");
    expect(REALESRGAN_PATH).toContain(".local/realesrgan");
  });

  // #1118: resolution moved to lib/ffmpeg-bins.mjs (behaviour covered in
  // lib/__tests__/ffmpeg-bins.test.mjs). Here only the shape this module's
  // consumers rely on — the constants still name a binary of each kind.
  it("FFMPEG_PATH / FFPROBE_PATH name the two binaries", () => {
    expect(FFMPEG_PATH).toMatch(/ffmpeg$/);
    expect(FFPROBE_PATH).toMatch(/ffprobe$/);
  });
});

// ─── Pipeline integration scenarios (spec ticket #05) ───

describe("pipeline integration scenarios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    existsSync.mockReset().mockReturnValue(true);
    execFileSync.mockReset().mockReturnValue("");
    execFileSync.mockReset().mockReturnValue("");
    spawnSync.mockReset().mockReturnValue({ status: 0, stdout: "", stderr: "" });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // Scenario #18: already-720p file → no upscale (pipeline scenario)
  it("pipeline: 720x1280 file returns original path (no upscale needed)", () => {
    execFileSync.mockReturnValue("720x1280");
    const result = autoUpscaleIfNeeded("/fake/content/assets/video.mp4");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/fake/content/assets/video.mp4");
  });

  // Scenario #9: 640x360 file → upscaled to 720p. Images now default to the
  // deterministic resample path so Real-ESRGAN's tile drops cannot split a
  // picture (2026-12-04 user rule).
  it("pipeline: 640x360 image is resampled, not tiled", () => {
    execFileSync.mockReturnValue("640x360");
    const result = autoUpscaleIfNeeded("/fake/content/assets/bg.jpg");
    expect(result.upscaled).toBe(true);
    expect(result.path).toContain("-resampled.");
    expect(result.strategy).toBe("resample");
  });

  // Scenario #13: no media in scene → skip (function receives non-existent path)
  it("pipeline: non-existent media file returns original path", () => {
    existsSync.mockReturnValue(false);
    const result = autoUpscaleIfNeeded("/fake/missing.mp4");
    expect(result.upscaled).toBe(false);
    expect(result.path).toBe("/fake/missing.mp4");
  });
});
