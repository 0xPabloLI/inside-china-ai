// Moore Threads 20,000-card cluster. Angle: capacity and delivery, not
// performance parity. Facts checked against the 2026-12-06 voluntary
// disclosure, Q3 report and official product page.

export const scenes = [
  {
    id: 1,
    name: "hook",
    visualType: "hook",
    layout: "media-led",
    hookFamily: "result-first",
    narrativeRole: "S",
    arcRole: "establisher",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "image",
      path: "assets/mtt-sgx5000.jpg",
      source: "Moore Threads MTT SGX5000 server, official product page, captured 2026-12-07",
      sourceUrl: "https://www.mthreads.com/product/S5000",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      upscale: "resample",
      animation: "none",
    },
    textPlacement: "outside-media",
    voiceover:
      "Moore Threads said 20,000 MTT S 5000 chips are running in one training cluster.",
    texts: {
      badge: "CHINA AI · MOORE THREADS",
      subject: "ONE CLUSTER",
      bigNumber: "20,000 GPUs",
      color: "amber",
    },
  },
  {
    id: 2,
    name: "chip",
    visualType: "narrative",
    layout: "media-bottom-bar",
    narrativeRole: "T",
    arcRole: "initial",
    mediaStrategy: "asset",
    mediaRole: "evidence",
    media: {
      type: "image",
      path: "assets/mtt-s5000-card.jpg",
      source: "Moore Threads MTT S5000 OAM module, official product page, captured 2026-12-07",
      sourceUrl: "https://www.mthreads.com/product/S5000",
      sourceLang: "zh",
      onScreenLanguage: "en",
      textKind: "product",
      fit: "contain",
      mode: "card",
      fill: "blur",
      upscale: "resample",
      animation: "none",
    },
    textPlacement: "outside-media",
    voiceover:
      "Each S5000 has 80 gigabytes of memory, 1.6 terabytes per second of bandwidth, and about 1,000 eight-bit teraflops.",
    texts: {
      company: "MTT S5000",
      action: "80 GB · 1.6 TB/S",
      result: "~1,000 TFLOPS · 8-BIT",
      source: "MOORE THREADS PRODUCT PAGE",
    },
  },
  {
    id: 3,
    name: "scale",
    visualType: "data",
    layout: "chart",
    narrativeRole: "A",
    arcRole: "peak",
    media: null,
    voiceover:
      "The company says it went from 1,000 chips in 2023 to 10,000 in 2024, and 20,000 now.",
    texts: {
      label: "SINGLE-CLUSTER GPU DELIVERY",
      subtext: "COMPANY MILESTONES",
      source: "COMPANY DISCLOSURES · DEC 2026",
    },
    info: {
      relationship: "magnitude",
      chart: "column",
      data: [
        { label: "2023", value: 1000 },
        { label: "2024", value: 10000 },
        { label: "2026", value: 20000 },
      ],
      unit: " chips",
      baseline: 0,
      sort: "none",
      highlight: "2026",
      decimals: 0,
    },
  },
  {
    id: 4,
    name: "revenue",
    visualType: "stat-reveal",
    layout: "hero-center",
    narrativeRole: "A",
    arcRole: "initial",
    media: null,
    voiceover:
      "Third-quarter revenue rose more than 17-fold. The first nine months turned profitable.",
    texts: {
      bigNumber: "+1,774%",
      label: "Q3 REVENUE, YEAR ON YEAR",
      subtext: "9M 2026: NET PROFIT POSITIVE",
      source: "Q3 2026 REPORT",
    },
  },
  {
    id: 5,
    name: "caveat",
    visualType: "narrative",
    layout: "stacked-cards",
    narrativeRole: "R",
    arcRole: "release",
    media: null,
    voiceover:
      "The filing said cumulative orders, not one purchase. Its software stack still trails NVIDIA's CUDA.",
    texts: {
      badge: "THE CAVEAT",
      company: "CUMULATIVE ORDERS",
      action: "NOT ONE PURCHASE",
      context: "OWN SOFTWARE STACK",
      result: "CUDA GAP REMAINS",
      source: "COMPANY FILING / PRODUCT PAGE",
    },
  },
  {
    id: 6,
    name: "cta",
    visualType: "cta",
    layout: "hero-center",
    narrativeRole: "T-Tell",
    arcRole: "release",
    media: null,
    voiceover: "A capacity story, with a software gap. Follow China AI News.",
    texts: {
      brand: "CHINA AI NEWS",
      brandHighlight: "AI",
      tagline: "CHINA AI, DECODED",
      action: "FOLLOW FOR MORE",
      topic: "MOORE THREADS · 20K",
    },
  },
];

export const metadata = {
  title: "Moore Threads Delivers 20,000 MTT S5000 Chips Into One Cluster",
  description:
    "Moore Threads has 20,000 MTT S5000 chips in one training cluster.\n\nThe filing says cumulative orders, not one purchase. Its software stack still trails CUDA.",
  commentHook:
    "20,000 domestic GPUs in one training cluster is a real capacity milestone. Can the software stack keep up?",
  trendingChecked: true,
  sources: [
    "https://pdf.dfcfw.com/pdf/H2_AN202612061832424341_1.pdf",
    "https://finance.sina.com.cn/roll/2026-12-06/doc-inkcfhvk7086011.shtml",
    "https://www.mthreads.com/product/S5000",
    "https://pdf.dfcfw.com/pdf/H2_AN202610281831121595_1.pdf",
  ],
};
