/**
 * TikTok Platform Profile — first profile instance (#219 ticket 01).
 *
 * Spec: docs/specs/spec-platform-profile-isolation.md
 * Ticket: .scratch/platform-profile/issues/01-profile-model-tiktok.md
 *
 * Publish-package rules migrated verbatim from lib/tiktok-rules.mjs (THRESHOLDS)
 * and lib/publish-utils.mjs (publish settings) — values are item-by-item
 * equivalent; platform source comments preserved. lib/tiktok-rules.mjs now
 * derives THRESHOLDS from this profile, so scene-rules.mjs / verify-video.mjs /
 * sync tests keep their behavior with zero changes to their import surface.
 *
 * Sources:
 *   - docs/tiktok/tiktok-best-practices.md (audit checklist B1-B9, API limits,
 *     hashtag strategy, 技术规格)
 *   - docs/refs/tiktok-skills/ (community skill references)
 *   - lib/publish-utils.mjs (Publora publish settings: 150MB cap, viewer/
 *     duet/stitch/commerce defaults, commercial disclosure rule)
 */

// ─── Thresholds (migrated verbatim from tiktok-rules.mjs THRESHOLDS) ───
// Centralized numeric thresholds for all TikTok checks.
// Drift detection test validates these match documented values.

const THRESHOLDS = {
  /**
   * Per-video duration ceiling in seconds (user decision 2026-11-09:
   * duration follows the content — no minimum, no pad-to-target). Longer
   * spines split into parts of about this length. Single source: verify-video
   * and the episode-evaluator both read this value.
   */
  maxDurationSec: 70,

  /**
   * Default target length for one short (user decision 2026-12-03: most
   * videos should land in the 30–40s band). Editorial default only — the
   * platform ceiling stays maxDurationSec above. Packages created on/after
   * 2026-12-03 read this in `checkScenePlanJustification`; a longer cut must
   * declare meta.scenePlan.maxDurationSec plus a one-sentence
   * meta.scenePlan.reason.
   */
  defaultTargetDurationSec: 40,

  /**
   * Writing-time gate for the default 40s target (100 = 40s × 2.5 wps).
   * Ceiling, not a target: `checkVoiceoverWordCount` fails above it by default
   * and `--long-form` downgrades that to a warning. A package that genuinely
   * needs longer declares meta.scenePlan.maxVoiceoverWords and its reason.
   */
  maxVoiceoverWords: 100,

  /** Pre-2026-12-03 packages keep the old 175-word budget (no retro-fail). */
  legacyMaxVoiceoverWords: 175,

  /** Max words per sentence for one-breath check */
  maxOneBreathWords: 25,

  /** Min scene count. 3 is the breaking-news floor, not a target: a
   *  single-point story can be 3-5 scenes and pass without padding. Raise
   *  it per package through meta.scenePlan when the story genuinely has more
   *  beats. */
  minScenes: 3,

  /** Default scene cap for the 30–40s band. A package that declares
   *  meta.scenePlan.maxScenes can go higher (up to the legacy 10). */
  maxScenes: 6,

  /** Pre-2026-12-03 packages keep the old 3–10 scene range (no retro-fail). */
  legacyMaxScenes: 10,

  /** B4: Hook VO vs text overlap — FAIL threshold (≥ this = Blocker) */
  hookTextOverlapFailThreshold: 0.8,

  /** Body-scene VO duplication: on-screen text repeating a verbatim VO
      phrase of ≥ this many words (normalized) = three-tier repetition */
  bodyTextDuplicateMinWords: 4,

  /** B4: Hook VO vs text overlap — WARN threshold (≥ this, < fail = Warning) */
  hookTextOverlapWarnThreshold: 0.5,

  /** Min source attribution scenes */
  minSourceScenes: 2,

  /** Min SEO keyword scenes */
  minKeywordScenes: 2,

  /** Min ratio of scenes with data points */
  minDataSceneRatio: 0.5,

  /** Teleprompter rhythm: max deviation from average (fraction) */
  teleprompterMaxDeviation: 0.15,

  /** CTA stacking: count per scene that triggers warning */
  ctaStackThreshold: 3,

  /** Max goal signals before warning */
  maxGoalSignals: 2,

  /** Hook greeting: max words to check from start */
  greetingCheckWords: 3,

  /**
   * Hook VO target band in seconds (#1231). Competitor hook median 5.0s
   * (docs/research/competitor-video-benchmarks-research.md §10.2). Measured on
   * the voiceover take (`audio/scene-durations.json`), not the rendered clip —
   * the clip adds the 0.5s recording buffer.
   */
  hookTargetMinSec: 4.5,
  hookTargetMaxSec: 5.0,

  /**
   * Hook VO accepted band, strict core n=24 p25–p75 (#1231). The 35-record 口径
   * is 4.3–6.8s; the doc uses the strict subset.
   */
  hookObservedMinSec: 4.1,
  hookObservedMaxSec: 6.6,

  /** Words-per-second rate for projecting VO seconds before TTS (#252 budget rate) */
  voiceoverEstimateWps: 2.5,
};

// ─── TikTok Profile ───

export const tiktokProfile = {
  platform: "tiktok",
  displayName: "TikTok",

  /**
   * Publish method: `manual-guide` is the default safe tier, so a run that
   * asks for nothing gets the human checklist. API auto-publish stays DISABLED
   * (zero-views prevention — bypasses AIGC label, trending audio, in-app
   * editing, geographic tag).
   */
  publishMethod: "manual-guide",

  /**
   * Publish methods this platform actually allows (#219 T03 — publish HITL
   * gate, spec Implementation Decisions 4). Publishing through a non-enabled
   * method fails closed.
   *
   * `cdp` is enabled because it IS the approved default path (user decision
   * 2026-10-25: prepare end to end after HITL, via the Studio web upload page).
   * Since #1181 (ruled 2026-11-13) the CDP method is draft-only: it prepares
   * the post and may save a Studio draft, but the public click is the
   * operator's. The method name still covers that path; the terminal action is
   * decided by `resolveUploadPrepAction()` in
   * `lib/platforms/upload-prep-policy.mjs`. Before #951 this array said
   * `["manual-guide"]` while `tiktok-upload-prep.mjs` drove CDP anyway — a
   * declaration with no consumer, which made "fails closed" false. The driver
   * now resolves its method through here, so removing `cdp` from this line
   * really does stop the driver.
   *
   * `api` stays out until the Content Posting API route is chosen (#210).
   */
  enabledPublishMethods: ["manual-guide", "cdp"],

  /** Artifact types: only `video` is implemented; `image-thread` reserved for #223/#208. */
  artifactTypes: ["video"],

  // ─── Caption rules ───

  caption: {
    /** buildCaption format: title + "\n\n" + description (description includes hashtags) */
    structure: "title + blank line + description (hashtags appended)",

    /** Caption ≤ 2,200 chars（API 限制）— tiktok-best-practices.md "API 限制"
     *  THE single caption-limit path (#219 T02): thresholds no longer carry a
     *  maxCaptionLength copy — consume profile.caption.maxLength. */
    maxLength: 2200,

    /** Title max length */
    titleMaxLength: 60,
  },

  // ─── Hashtag rules ───

  hashtags: {
    /** 3-5 个 hashtag，混合 reach（1 个大类 + niche + 视频特定）—
     * tiktok-best-practices.md "Hashtag 策略"；堆砌在 2026 无效
     * (single-path: thresholds no longer carry minHashtags/maxHashtags) */
    min: 3,
    max: 5,
  },

  // ─── AI disclosure（《标识办法》2025-09-01 起为法定义务）───

  aiDisclosure: {
    required: true,
    /** In-app toggle label in the TikTok upload flow */
    label: "AI-generated content",
    /** Entry step in manualGuide below */
    guideStepId: "aigc-label",
    /** TikTok requires AI content labeling. Not labeling = penalty.
     * #1 cause of zero views for AI-voiced videos. */
    note: "AI-generated content must be labeled in-app; unlabeled AI content is penalized.",
    /** Rendered checklist line when the pipeline detects no AI voice
     * (#219 T03 — the aigc-label step's no-voice variant). */
    noVoiceLabel: "(No AI voice detected — AIGC label not needed)",
  },

  // ─── Video file constraints ───

  video: {
    /** Publora limit: 150MB for videos (publish-utils.mjs validateVideoFile) */
    maxSizeBytes: 150 * 1024 * 1024,

    /** 视频 ≤ 10 分钟（API 限制；原生上传可达 60 分钟）—
     * tiktok-best-practices.md "API 限制" */
    maxDurationSeconds: 600,

    /** Publish path enforces MP4; TikTok API also accepts MOV/WebM（最低 23 FPS） */
    containerFormats: ["mp4"],

    /** 帧率：23fps 推荐，最高 60fps — tiktok-best-practices.md "技术规格" */
    minFps: 23,
  },

  // ─── Cover spec（video 组条件字段，shape 契约在 declaresVideo 时要求）───
  // #216 试点实测结论可直接落成规格

  cover: {
    /** 分辨率：1080×1920（9:16 竖屏）— tiktok-best-practices.md "技术规格" */
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
  },

  // ─── Privacy settings (Publora publish API defaults) ───
  // NOTE: Publora may invert allow* booleans to TikTok's disable_* flags —
  // test with SELF_ONLY before trusting values (publish-utils.mjs note).

  privacy: {
    defaultViewerSetting: "PUBLIC_TO_EVERYONE",
    allowComments: true,
    /** Duet disabled by default */
    allowDuet: false,
    /** Stitch disabled by default */
    allowStitch: false,
  },

  // ─── Commerce constraints ───

  commerce: {
    /** TikTok commercial disclosure rule: commercialContent=true requires
     * brandOrganic or brandedContent to also be true (enforced by
     * publish-utils.mjs buildTiktokSettings). */
    commercialContentRequiresBrand: true,
    defaultCommercialContent: false,
    defaultBrandOrganic: false,
    defaultBrandedContent: false,
  },

  // ─── Manual guide step sequence (THE source — publish-utils renders from
  //     here, no mirror copy; #219 T03) ───
  // `label` is the exact checklist line template ({videoPath}/{slug} are
  // substituted by the renderer); `detail` lines render indented beneath it.
  // Step order and copy are item-by-item equivalent to the pre-T03 guide
  // (golden-pinned in __tests__/publisher-profile.test.mjs), with two
  // deliberate #964 corrections on 2026-11-01: Location and the in-app edit
  // step are marked optional and their unmeasured claims are no longer stated
  // as algorithm facts.

  manualGuide: {
    steps: [
      { id: "open-app", label: "Open TikTok app → Tap [+] to upload" },
      { id: "select-video", label: "Select video file: {videoPath}" },
      {
        id: "aigc-label",
        label: '⚠️  CRITICAL: Toggle "AI-generated content" ON',
        detail: [
          "TikTok requires AI content labeling. Not labeling = penalty.",
          "This is the #1 cause of zero views for AI-voiced videos.",
        ],
        /** Swapped for aiDisclosure.noVoiceLabel when no AI voice is detected */
        omitWithoutAIVoice: true,
      },
      { id: "paste-caption", label: "Paste caption above into description field" },
      {
        id: "edit-sticker",
        label:
          'Tap "Edit" → Add a text sticker or effect (optional; the algorithm bonus is unmeasured)',
        detail: [
          "Optional. The in-app editing signal is unmeasured; skip it if the pre-rendered video is ready.",
        ],
      },
      {
        id: "add-sound",
        // Was an app-only manual step, then scripted on 2026-10-24 via the web
        // upload page's 音乐 (Music) tab. Corrected 2026-10-25 after the first
        // real publish, because the scripted path had two defects that both
        // failed SILENTLY:
        //
        //   1. The volume slider is a custom TUX component; writing to the
        //      0x0 `input[type=range]` inside it changed nothing while the
        //      script reported "-20 dB". The music therefore stayed at 0 dB —
        //      ~1 dB ABOVE the narration — which is the opposite of the mix we
        //      want. The script now clicks the real slider and reads the value
        //      back, and refuses to continue if it does not match.
        //   2. Attaching alone does not apply anything: the editor has to be
        //      saved (保存) before the music joins the clip, and the publish
        //      button sits below the fold behind the editor overlay.
        //
        // The web flow DOES credit the attached sound. The 2026-10-25 note
        // that the published post still reads "原声 - Chinaainews" was wrong:
        // it described the un-saved editor state. Rechecked 2026-10-26 through
        // `player/v1/...?music_info=1`, live post 7700554811866909970 credits
        // "Breaking News - Voxie" (an independent catalog sound). Whether a web
        // attach gets the same distribution weighting as an in-app pick is
        // unmeasured; the run's coverage diff lists the app-only steps.
        //
        // STANDING DEFAULT (user, 2026-10-25): once the video is approved at
        // HITL, prepare it end to end — attach the music bed, set its level,
        // disclose AIGC — without coming back with a BGM question. Since #1181
        // (ruled 2026-11-13) the run stops before 发布: the operator reviews the
        // prepared tab and clicks the public button.
        label: "Audio: attach the music bed at the calibrated level, then stop for the operator",
        detail: [
          "Automation (one pass, after HITL approval):",
          'node scripts/short-video/tiktok-upload-prep.mjs --video <mp4> --content <id> --sound "Breaking News" --sound-owner Voxie --volume-db -15',
          "The run never clicks 发布 (#1181): it leaves the prepared tab open; review it and click the public button yourself.",
          "Adding --save-draft ends in a web Studio draft instead, but a saved draft drops the attached sound and does not reach the phone app.",
          "Set the level by measurement: a -20 dB slider reading measured 22.2 dB below the narration on the live post.",
          "-15 dB lands near -17 dB, mid-range in the 15-25 dB guidance for music under speech.",
          "The script reads the slider back and aborts if it misses by more than 1 dB.",
        ],
      },
      {
        id: "location",
        label: 'Tap "Location" → Select a region (optional)',
        detail: [
          "Optional: the successful manual posts did not tag one (user-confirmed 2026-11-01).",
          "The CDP web path has no Location control, and a Studio draft does not sync to the phone app; add one by exporting the mp4 and uploading it in the app (the web caption, sound and AIGC choices are redone there).",
        ],
      },
      { id: "privacy", label: 'Set privacy to "Public" (or "Friends" for testing)' },
      { id: "publish", label: "Publish" },
      {
        id: "first-hour-engagement",
        label: "First hour: Reply to EVERY comment (engagement signal)",
      },
      {
        id: "pin-comment",
        label: "Pin a comment with article link (when domain is live):",
        detail: ["https://chinaai.news/posts/{slug}"],
      },
    ],
  },

  // ─── Full numeric threshold set (B1-B9 audit checks) ───
  // Consumed via the lib/tiktok-rules.mjs re-export — do not duplicate these
  // numbers elsewhere; derive or import instead.

  thresholds: THRESHOLDS,
};
