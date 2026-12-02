export const meta = {
  article: "tripo-h35-vast",
  subject: "tripo",
  pipelineId: "tripo-h35-vast",
  title: "Tripo H3.5 Preview: One Image, a Print-Ready Mesh",
  renderer: "remotion",
  audio: {
    mode: "voice-only",
    reason: "No BGM by user preference; official demo audio is not used",
  },
  createdAt: "2026-11-29",
  // Measured from content/tripo-h35-vast/assets/ on 2026-11-29:
  // two official motion clips totalling 15.1 counted seconds, plus eight official stills.
  videoFit: 5,
  videoFitFormat: "demo-led",
  assetReady: 1,
  videoFitHook:
    "Official H3.5 print-wall clip at frame one: red print-ready sculptures fill the frame.",
  videoFitEvidence:
    "assets/tripo-h35-printwall.mp4 5.1s official H3.5 demo, 2560×1440; assets/tripo-h35-knight.mp4 10.1s official H3.5 demo, 2560×1440; assets/printability-ui.jpg official Tripo Studio printability check; assets/physical-angel.jpg official physical print; assets/tripo-h35-relief.jpg official print frame; assets/mermaid-model.jpg 1000×1000; assets/mermaid-reference.jpg 1024×1024; assets/knight-model.jpg 1000×1000; assets/knight-reference.jpg 1024×1024; assets/cover.jpg 1920×1080",
  storySpine: {
    phenomenon:
      "Tripo H3.5 Preview turns images or text into high-fidelity 3D meshes up to five million triangles. It adds Check Printability and Auto Fix in Tripo Studio, and exports meshes to slicers or STL, 3MF and OBJ. QuantumBit reported 192 blind comparisons where H3.5 took first place 82 times, 42.8 percent, 2.3 times the runner-up.",
    caveat:
      "H3.5 is a Preview, not a final release. Generation costs 30 credits during Preview, Auto Fix costs 10, and free users can generate but cannot export. Printability checks judge geometry, not every printer profile or material.",
    storyType: "product-launch",
  },
  topics: ["china-ai", "3d-generation", "tripo", "vast", "3d-printing", "generative-ai"],
  keyEntities: {
    companies: ["vast", "tripo"],
    people: [],
    models: ["tripo-h35-preview"],
  },
  dataPoints: [
    "Tripo official blog, updated 2026-11-27: H3.5 Preview supports image or text to 3D, up to 5 million triangles, Check Printability and Auto Fix in Tripo Studio.",
    "Tripo official blog: H3.5 Preview generation costs 30 credits during Preview; Auto Fix costs 10 credits; Check Printability is free; free users can generate but cannot export.",
    "Tripo official blog: H3.1 caps at 2 million triangles and 50K quads; H3.5 Preview caps at 5 million triangles.",
    "Tripo official blog: export STL, 3MF or OBJ, or send to Bambu Studio, Creality Print, OrcaSlicer, ElegooSlicer and Blueprint Studio.",
    "Tripo Studio printability panel shown at 200.0 mm height: Ready to Print, Watertight Yes, Non-manifold Edges 0, Thin Walls 4.68 percent.",
    "QuantumBit, 2026-11-26: 192 blind model comparisons, H3.5 ranked first 82 times, 42.8 percent, 2.3 times the runner-up; 3D relief text recognition 90.7 percent vs H3.1 46.1 percent.",
    "Tripo API docs: model id v3.5-20261108 is listed as H3.5 recommended; geometry_quality=detailed supports up to 5,000,000 triangles.",
    "Official H3.5 demo: 39.84 seconds, 2560×1440, H.264 and AAC, 27,146,398 bytes.",
  ],
  hashtags: ["#chinaai", "#tripo", "#3dprinting", "#generativeai", "#chinatech"],
};
