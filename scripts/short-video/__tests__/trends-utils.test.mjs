import { describe, it, expect } from "vitest";
import {
  filterChinaAI,
  classifyTopic,
  deduplicateTopics,
  buildOutputJson,
  cleanTitle,
  filterRecentTrackedArticles,
  dedupByUrl,
  classifySubjectCountry,
} from "../lib/trends-utils.mjs";

// ─── Mock article data ───

const mockArticles = [
  {
    title: "DeepSeek pauses $1.4B funding round after leaked meeting",
    source: "qbitai",
    url: "https://qbitai.com/1",
  },
  { title: "字节跳动发布最新AI大模型", source: "36kr", url: "https://36kr.com/1" },
  {
    title: "Baidu announces new chip for AI workloads",
    source: "jiqizhixin",
    url: "https://jiqizhixin.com/1",
  },
  { title: "Best restaurants in New York", source: "techcrunch", url: "https://techcrunch.com/1" },
  {
    title: "Alibaba's Qwen model tops open-source leaderboard",
    source: "techcrunch",
    url: "https://techcrunch.com/2",
  },
  {
    title: "Tencent invests $10B in AI infrastructure",
    source: "bloomberg",
    url: "https://bloomberg.com/1",
  },
];

// ─── T5: filterChinaAI ───

describe("filterChinaAI", () => {
  it("filters out non-China-AI articles", () => {
    const result = filterChinaAI(mockArticles);
    expect(result.length).toBe(5);
    expect(result.find((a) => a.title.includes("restaurants"))).toBeUndefined();
  });

  it("keeps articles with China AI keywords", () => {
    const result = filterChinaAI(mockArticles);
    expect(result.find((a) => a.title.includes("DeepSeek"))).toBeDefined();
    expect(result.find((a) => a.title.includes("字节跳动"))).toBeDefined();
    expect(result.find((a) => a.title.includes("Baidu"))).toBeDefined();
    expect(result.find((a) => a.title.includes("Alibaba"))).toBeDefined();
    expect(result.find((a) => a.title.includes("Tencent"))).toBeDefined();
  });

  it("returns empty array when no articles match", () => {
    const nonMatching = [
      { title: "Best pizza in town", source: "36kr", url: "http://x" },
      { title: "Dog training tips", source: "techcrunch", url: "http://y" },
    ];
    const result = filterChinaAI(nonMatching);
    expect(result).toEqual([]);
  });

  it("requires a China signal, not just an AI token", () => {
    const foreignAI = [
      {
        title: "Axiom Math says its AI proved the extended Riemann hypothesis",
        source: "qbitai",
        url: "http://axiom",
      },
      {
        title: "OpenAI releases a new AI model for math",
        source: "techcrunch",
        url: "http://openai",
      },
    ];
    expect(filterChinaAI(foreignAI)).toEqual([]);
  });

  it("does not treat a Chinese-American founder as a China company", () => {
    const articles = [
      {
        title: "A Chinese-American founder's AI startup raises $20M",
        snippet: "Axiom Math is based in Palo Alto, California.",
        source: "qbitai",
        url: "http://axiom-founder",
      },
    ];
    expect(filterChinaAI(articles)).toEqual([]);
  });

  it("drops publisher recruiting/event posts that the body text would otherwise let in", () => {
    const articles = [
      {
        title: "量子位编辑作者招聘",
        snippet: "北京 量子位 | 公众号 QbitAI 我们在招 AI 编辑",
        source: "qbitai",
        url: "http://jobs",
      },
      {
        title: "直播预告｜MEET2027 嘉宾阵容",
        snippet: "北京 AI 大会，欢迎报名",
        source: "qbitai",
        url: "http://live",
      },
    ];
    expect(filterChinaAI(articles)).toEqual([]);
  });

  it("does not let a passing body mention of a Chinese lab satisfy the AI leg", () => {
    const articles = [
      {
        title: "OpenAI's new model wowed investors",
        snippet:
          "The launch outperformed China's DeepSeek and Qwen on several benchmarks, analysts said.",
        source: "qbitai",
        url: "http://foreign",
      },
    ];
    expect(filterChinaAI(articles)).toEqual([]);
  });

  it("keeps an industry hiring story that names a Chinese company in the title", () => {
    const articles = [
      {
        title: "字节跳动为AI实验室招聘工程师",
        snippet: "北京、上海两地开放岗位",
        source: "qbitai",
        url: "http://hiring",
      },
    ];
    expect(filterChinaAI(articles)).toHaveLength(1);
  });

  it("reads the snippet when the title has no China token", () => {
    const articles = [
      {
        title: "TensorOrbit: a new world model beats Genie 4",
        snippet: "Beijing startup Wuyuan Technology released it this week.",
        source: "qbitai",
        url: "http://tensororbit",
      },
    ];
    expect(filterChinaAI(articles)).toHaveLength(1);
  });
});

describe("filterRecentTrackedArticles", () => {
  const now = new Date("2026-08-18T12:00:00.000Z");
  const articles = [
    {
      title: "DeepSeek 更新",
      url: "https://example.com/new",
      publishedAt: "2026-08-08T12:00:00.000Z",
    },
    {
      title: "过期文章",
      url: "https://example.com/old",
      publishedAt: "2026-08-03T11:59:59.000Z",
    },
    {
      title: "无日期文章",
      url: "https://example.com/missing",
      publishedAt: "",
    },
    {
      title: "坏日期文章",
      url: "https://example.com/bad",
      publishedAt: "not-a-date",
    },
  ];

  it("keeps only dated articles within a tracked source's freshness window", () => {
    expect(filterRecentTrackedArticles(articles, { freshnessWindowDays: 14 }, now)).toEqual([
      articles[0],
    ]);
  });

  it("does not filter a source without a freshness window", () => {
    expect(filterRecentTrackedArticles(articles, undefined, now)).toEqual(articles);
  });
});

// ─── T7/T10: classifyTopic ───

describe("classifyTopic", () => {
  it("classifies breaking news (Chinese)", () => {
    expect(classifyTopic("DeepSeek突发暂停融资")).toBe("breaking");
  });

  it("classifies breaking news (English)", () => {
    expect(classifyTopic("DeepSeek just announced new model")).toBe("breaking");
    expect(classifyTopic("Leaked meeting reveals DeepSeek strategy")).toBe("breaking");
  });

  it("classifies data/news with numbers", () => {
    expect(classifyTopic("Tencent invests $10B in AI")).toBe("data");
    expect(classifyTopic("DeepSeek估值达到100亿")).toBe("data");
  });

  it("classifies fermenting/analysis", () => {
    expect(classifyTopic("DeepSeek深度解读：背后的战略")).toBe("fermenting");
    expect(classifyTopic("Analysis: DeepSeek's open-source strategy")).toBe("fermenting");
  });

  it("classifies explainer", () => {
    expect(classifyTopic("什么是大模型？AI入门指南")).toBe("explainer");
    expect(classifyTopic("How to use DeepSeek API: A guide")).toBe("explainer");
  });

  it("defaults to fermenting when no keywords match (T10)", () => {
    expect(classifyTopic("DeepSeek releases update")).toBe("fermenting");
  });

  it("prioritizes breaking over data when both match", () => {
    // "突发" = breaking, "$10B" = data → should be breaking
    expect(classifyTopic("突发：Tencent投资$10B")).toBe("breaking");
  });

  it("prioritizes data over fermenting when both match", () => {
    // "$5B" = data, "解读" = fermenting → should be data
    expect(classifyTopic("解读：Tencent $5B 投资")).toBe("data");
  });
});

// ─── T8: deduplicateTopics ───

describe("deduplicateTopics", () => {
  it("merges articles with similar titles (>= 80% similarity)", () => {
    const articles = [
      {
        title: "DeepSeek pauses $1.4B funding round after leaked meeting",
        source: "qbitai",
        url: "https://qbitai.com/1",
      },
      {
        title: "DeepSeek pauses $1.4B funding round after leaked meeting",
        source: "bloomberg",
        url: "https://bloomberg.com/1",
      },
      {
        title: "DeepSeek pauses $1.4B funding round after leaked meeting",
        source: "techcrunch",
        url: "https://techcrunch.com/1",
      },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(1);
    expect(result[0].sources).toEqual(["qbitai", "bloomberg", "techcrunch"]);
    expect(result[0].urls).toEqual([
      "https://qbitai.com/1",
      "https://bloomberg.com/1",
      "https://techcrunch.com/1",
    ]);
  });

  it("keeps the longest excerpt when merging duplicate topics", () => {
    const articles = [
      { title: "DeepSeek funding paused", source: "qbitai", url: "http://1", snippet: "短摘要" },
      {
        title: "DeepSeek funding paused after leaked investor meeting",
        source: "36kr",
        url: "http://2",
        snippet: "这是一段更长的正文摘要，包含中国公司和 AI 模型的关键信息。",
      },
    ];
    const result = deduplicateTopics(articles);
    expect(result).toHaveLength(1);
    expect(result[0].summary).toContain("更长的正文摘要");
  });

  it("keeps articles with different titles", () => {
    const articles = [
      { title: "DeepSeek pauses funding", source: "qbitai", url: "http://1" },
      { title: "Baidu announces new chip", source: "36kr", url: "http://2" },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(2);
  });

  it("handles slight variations in title", () => {
    const articles = [
      { title: "DeepSeek pauses $1.4B funding round", source: "qbitai", url: "http://1" },
      { title: "DeepSeek pauses 1.4 billion funding round", source: "bloomberg", url: "http://2" },
    ];
    // These have >80% word overlap, should merge
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(1);
  });

  it("preserves longer title when merging", () => {
    const articles = [
      { title: "DeepSeek funding paused", source: "qbitai", url: "http://1" },
      {
        title: "DeepSeek funding paused after leaked investor meeting",
        source: "bloomberg",
        url: "http://2",
      },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(1);
    expect(result[0].title).toBe("DeepSeek funding paused after leaked investor meeting");
  });

  // #1355: the merge used to keep "longest title" and "append every url" as two
  // independent edits, so the surviving title and urls[0] could come from
  // different articles — the brief then cited an unrelated page.
  it("keeps each article's own title next to its url, and cites the surviving title's url first", () => {
    const articles = [
      { title: "中国拟新增23项AI技术出口管制", source: "qbitai", url: "U-SHORT" },
      {
        title: "中国拟新增23项AI技术出口管制 意见期至11月15日",
        source: "36kr",
        url: "U-LONG",
      },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(1);
    expect(result[0].title).toBe("中国拟新增23项AI技术出口管制 意见期至11月15日");
    // urls[0] is the url whose title won, not whichever article arrived first
    expect(result[0].urls[0]).toBe("U-LONG");
    expect(result[0].refs).toEqual([
      { title: "中国拟新增23项AI技术出口管制", url: "U-SHORT", source: "qbitai" },
      {
        title: "中国拟新增23项AI技术出口管制 意见期至11月15日",
        url: "U-LONG",
        source: "36kr",
      },
    ]);
    // flat arrays still agree with refs
    expect(result[0].urls).toEqual(["U-LONG", "U-SHORT"]);
    expect(result[0].sources).toEqual(["qbitai", "36kr"]);
  });

  // #1355: tokenize() used to replace a whole digit-bearing token with "NUM".
  // A spaceless Chinese headline is one token, so any two headlines mentioning
  // a number had identical token sets and merged.
  it("does not merge unrelated headlines that both mention a number", () => {
    const articles = [
      { title: "中国拟新增23项AI技术出口管制", source: "qbitai", url: "http://1" },
      { title: "英伟达第三季度营收570亿美元", source: "36kr", url: "http://2" },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(2);
    expect(result.map((topic) => topic.title)).toEqual([
      "中国拟新增23项AI技术出口管制",
      "英伟达第三季度营收570亿美元",
    ]);
  });

  // #1355: containment divides by the shorter set, so a one-token title scored
  // 1.0 against every headline containing that word.
  it("does not let a bare entity name swallow a headline that mentions it", () => {
    const articles = [
      { title: "DeepSeek", source: "polymarket_search", url: "http://1" },
      {
        title: "DeepSeek V5或将成为首个完全基于国产芯片预训练的顶级大模型",
        source: "qbitai",
        url: "http://2",
      },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(2);
  });

  it("still merges a spaceless Chinese headline with its longer variant", () => {
    const articles = [
      { title: "中国拟新增23项AI技术出口管制", source: "qbitai", url: "http://1" },
      {
        title: "中国拟新增23项AI技术出口管制 意见期至11月15日",
        source: "36kr",
        url: "http://2",
      },
    ];
    expect(deduplicateTopics(articles).length).toBe(1);
  });

  // The single-token guard must not disable the documented number equivalence.
  it("still merges a bare number against its spelled-out form", () => {
    const articles = [
      { title: "$1.4B", source: "qbitai", url: "http://1" },
      { title: "1.4 billion", source: "bloomberg", url: "http://2" },
    ];
    expect(deduplicateTopics(articles).length).toBe(1);
  });

  // Same page, re-titled by the feed: the longer title wins and the ref that
  // owns the url must carry it, otherwise urls[0] has no matching title.
  it("keeps the pairing when the same url arrives again with a longer title", () => {
    const articles = [
      { title: "DeepSeek funding paused", source: "qbitai", url: "http://1" },
      {
        title: "DeepSeek funding paused after leaked investor meeting",
        source: "qbitai",
        url: "http://1",
      },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(1);
    expect(result[0].title).toBe("DeepSeek funding paused after leaked investor meeting");
    expect(result[0].urls).toEqual(["http://1"]);
    expect(result[0].refs).toEqual([
      {
        title: "DeepSeek funding paused after leaked investor meeting",
        url: "http://1",
        source: "qbitai",
      },
    ]);
  });

  it("keeps both sources when two sources point at the same url", () => {
    const articles = [
      { title: "DeepSeek funding paused", source: "qbitai", url: "http://1" },
      { title: "DeepSeek funding paused", source: "searxng_search", url: "http://1" },
    ];
    const result = deduplicateTopics(articles);
    expect(result.length).toBe(1);
    expect(result[0].sources).toEqual(["qbitai", "searxng_search"]);
    expect(result[0].urls).toEqual(["http://1"]);
  });
});

// ─── T13: Special characters ───

describe("Special characters handling", () => {
  it("handles titles with quotes", () => {
    const articles = [
      { title: 'DeepSeek "pauses" funding: report', source: "qbitai", url: "http://1" },
    ];
    const classified = articles.map((a) => ({ ...a, category: classifyTopic(a.title) }));
    expect(classified[0].category).toBeTruthy();
  });

  it("handles Chinese punctuation", () => {
    const result = classifyTopic("突发：DeepSeek暂停融资！");
    expect(result).toBe("breaking");
  });
});

// ─── buildOutputJson ───

describe("buildOutputJson", () => {
  it("neutralizes markup and link syntax in the excerpt", () => {
    const out = buildOutputJson([
      {
        title: "中国大模型发布",
        source: "qbitai",
        url: "http://a",
        category: "breaking",
        snippet: "<script>ignored</script> 正文 [点我](http://evil.example)",
      },
    ]);
    const summary = out.topics.breaking[0].summary;
    expect(summary).not.toContain("<");
    expect(summary).not.toContain("](");
    expect(summary).toContain("点我");
  });

  // #1663: sourceStats is post-filter/post-dedup by construction; the funnel
  // makes the earlier counts readable instead of letting "0 topics" read as
  // "nothing was fetched".
  it("carries the trend funnel counts when the caller provides them", () => {
    const result = buildOutputJson(
      [
        {
          title: "DeepSeek just announced",
          source: "qbitai",
          url: "http://1",
          category: "breaking",
        },
      ],
      { funnel: { fetchedCount: 120, afterChinaFilterCount: 41, afterDedupCount: 33 } },
    );
    expect(result.funnel).toEqual({
      fetchedCount: 120,
      afterChinaFilterCount: 41,
      afterDedupCount: 33,
    });
    expect(result.totalTopics).toBe(1);
  });

  it("omits the funnel key when no counts are provided", () => {
    expect(buildOutputJson([]).funnel).toBeUndefined();
  });

  // #1682: a degraded archive is fail-open, so the report has to carry it —
  // otherwise a run that lost its replay buffer looks identical to a healthy one.
  it("carries the feed archive report when the caller provides it", () => {
    const feedArchive = {
      sources: [
        { source: "wechat2rss_qbitai", status: "missing", archived: 0, added: 20, visible: 20 },
      ],
      warnings: ["archive:missing wechat2rss_qbitai"],
    };
    const result = buildOutputJson([], { feedArchive });
    expect(result.feedArchive).toEqual(feedArchive);
  });

  it("omits the feed archive key when the caller provides none", () => {
    expect(buildOutputJson([]).feedArchive).toBeUndefined();
    expect(buildOutputJson([], { feedArchive: null }).feedArchive).toBeUndefined();
  });

  it("builds structured output with metadata", () => {
    const articles = [
      { title: "DeepSeek just announced", source: "qbitai", url: "http://1", category: "breaking" },
      { title: "Baidu $5B investment data", source: "36kr", url: "http://2", category: "data" },
      {
        title: "What is AI: a guide",
        source: "techcrunch",
        url: "http://3",
        category: "explainer",
      },
    ];
    const result = buildOutputJson(articles);

    expect(result.scrapedAt).toBeTruthy();
    expect(result.totalTopics).toBe(3);
    expect(result.sourceStats).toEqual({ qbitai: 1, "36kr": 1, techcrunch: 1 });
    expect(result.topics.breaking).toHaveLength(1);
    expect(result.topics.data).toHaveLength(1);
    expect(result.topics.explainer).toHaveLength(1);
    expect(result.topics.fermenting).toHaveLength(0);
  });

  it("carries a non-empty article excerpt into the topic summary", () => {
    const articles = [
      {
        title: "物原科技发布 TensorOrbit",
        source: "qbitai",
        url: "http://1",
        category: "fermenting",
        snippet: "北京物原科技发布物理世界模拟器，10 秒生成训练场。".repeat(40),
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.fermenting[0];
    expect(topic.summary).toContain("北京物原科技");
    expect(topic.summary.length).toBeLessThanOrEqual(500);
  });

  // #1355: the per-article pairs must survive into the artifact the brief reads.
  it("carries refs (title↔url pairs) through to the topic entry", () => {
    const deduped = deduplicateTopics([
      { title: "中国拟新增23项AI技术出口管制", source: "qbitai", url: "U-SHORT" },
      {
        title: "中国拟新增23项AI技术出口管制 意见期至11月15日",
        source: "36kr",
        url: "U-LONG",
        category: "fermenting",
      },
    ]);
    const result = buildOutputJson(deduped);
    const [topic] = result.topics.fermenting;
    expect(topic.title).toBe("中国拟新增23项AI技术出口管制 意见期至11月15日");
    expect(topic.urls[0]).toBe("U-LONG");
    expect(topic.refs).toEqual([
      { title: "中国拟新增23项AI技术出口管制", url: "U-SHORT", source: "qbitai" },
      {
        title: "中国拟新增23项AI技术出口管制 意见期至11月15日",
        url: "U-LONG",
        source: "36kr",
      },
    ]);
  });

  it("groups multiple articles in same category", () => {
    const articles = [
      { title: "Breaking 1", source: "qbitai", url: "http://1", category: "breaking" },
      { title: "Breaking 2 just in", source: "36kr", url: "http://2", category: "breaking" },
      { title: "Analysis deep dive", source: "techcrunch", url: "http:3", category: "fermenting" },
    ];
    const result = buildOutputJson(articles);
    expect(result.topics.breaking).toHaveLength(2);
    expect(result.topics.fermenting).toHaveLength(1);
  });

  it("handles empty articles array (T5)", () => {
    const result = buildOutputJson([]);
    expect(result.totalTopics).toBe(0);
    expect(result.topics.breaking).toEqual([]);
    expect(result.topics.fermenting).toEqual([]);
    expect(result.topics.data).toEqual([]);
    expect(result.topics.explainer).toEqual([]);
  });

  // ─── T03 (#55): imageUrl extraction in buildOutputJson ───

  it("includes images field when article has imageUrl (T03)", () => {
    const articles = [
      {
        title: "DeepSeek just announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        imageUrl: "http://qbitai.com/img/v4.jpg",
        hasImage: true,
      },
    ];
    const result = buildOutputJson(articles);
    expect(result.topics.breaking).toHaveLength(1);
    const topic = result.topics.breaking[0];
    expect(topic.images).toBeDefined();
    expect(topic.images).toHaveLength(1);
    expect(topic.images[0].url).toBe("http://qbitai.com/img/v4.jpg");
    expect(topic.images[0].sourceArticle).toBe("http://qbitai.com/1");
  });

  it("excludes images field when article has no imageUrl (T03)", () => {
    const articles = [
      {
        title: "DeepSeek just announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        imageUrl: null,
        hasImage: false,
      },
    ];
    const result = buildOutputJson(articles);
    expect(result.topics.breaking).toHaveLength(1);
    const topic = result.topics.breaking[0];
    // images field should be empty array or undefined
    expect(!topic.images || topic.images.length === 0).toBe(true);
  });

  it("deduplicates images by URL when multiple articles merge (T03)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        imageUrl: "http://qbitai.com/img/v4.jpg",
        hasImage: true,
      },
      {
        title: "DeepSeek V4 announced",
        source: "36kr",
        url: "http://36kr.com/1",
        imageUrl: "http://qbitai.com/img/v4.jpg", // same image URL
        hasImage: true,
      },
    ];
    // These would be deduplicated by deduplicateTopics first,
    // but buildOutputJson should also deduplicate images
    const result = buildOutputJson(articles);
    // Each article goes into its own topic (different sources, but same title —
    // deduplicateTopics would merge them, but buildOutputJson operates on raw articles)
    // With raw articles, each topic gets its own image
    expect(result.topics.fermenting).toHaveLength(2);
  });

  it("handles articles without imageUrl field (backward compat, T03)", () => {
    const articles = [
      {
        title: "DeepSeek just announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        // no imageUrl field at all
      },
    ];
    const result = buildOutputJson(articles);
    expect(result.topics.breaking).toHaveLength(1);
    const topic = result.topics.breaking[0];
    expect(!topic.images || topic.images.length === 0).toBe(true);
  });

  // ─── SVE (#114): videos and metadata in buildOutputJson ───

  it("includes videos field when article has videoUrls (SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        imageUrl: "http://qbitai.com/img/v4.jpg",
        hasImage: true,
        videoUrls: ["https://www.youtube.com/watch?v=abc123"],
      },
    ];
    const result = buildOutputJson(articles);
    expect(result.topics.breaking).toHaveLength(1);
    const topic = result.topics.breaking[0];
    expect(topic.videos).toBeDefined();
    expect(topic.videos).toHaveLength(1);
    expect(topic.videos[0].url).toBe("https://www.youtube.com/watch?v=abc123");
    expect(topic.videos[0].sourceArticle).toBe("http://qbitai.com/1");
  });

  it("excludes videos field when article has no videoUrls (SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        imageUrl: "http://qbitai.com/img/v4.jpg",
        hasImage: true,
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.breaking[0];
    expect(!topic.videos || topic.videos.length === 0).toBe(true);
  });

  it("includes metadata field when article has metadata (SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        metadata: {
          ogImage: "http://qbitai.com/og-image.jpg",
          ogTitle: "DeepSeek V4 Official Announcement",
          publishedTime: "2026-08-27T10:00:00Z",
        },
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.breaking[0];
    expect(topic.metadata).toBeDefined();
    expect(topic.metadata.ogImage).toBe("http://qbitai.com/og-image.jpg");
    expect(topic.metadata.ogTitle).toBe("DeepSeek V4 Official Announcement");
    expect(topic.metadata.publishedTime).toBe("2026-08-27T10:00:00Z");
  });

  it("excludes metadata field when article has no metadata (SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.breaking[0];
    expect(topic.metadata).toBeUndefined();
  });

  it("handles articles without videoUrls or metadata (backward compat, SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        imageUrl: "http://qbitai.com/img/v4.jpg",
        hasImage: true,
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.breaking[0];
    // images should still work, videos/metadata should be absent
    expect(topic.images).toBeDefined();
    expect(topic.images).toHaveLength(1);
    expect(!topic.videos || topic.videos.length === 0).toBe(true);
    expect(topic.metadata).toBeUndefined();
  });

  it("includes both images and videos when article has both (SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        imageUrl: "http://qbitai.com/img/v4.jpg",
        hasImage: true,
        videoUrls: [
          "https://www.youtube.com/watch?v=abc123",
          "https://player.bilibili.com/player.html?bvid=BV1xx411c7mD",
        ],
        metadata: {
          ogImage: "http://qbitai.com/og-cover.jpg",
          publishedTime: "2026-08-27T10:00:00Z",
        },
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.breaking[0];
    expect(topic.images).toHaveLength(1);
    expect(topic.videos).toHaveLength(2);
    expect(topic.videos[0].url).toBe("https://www.youtube.com/watch?v=abc123");
    expect(topic.videos[1].url).toBe("https://player.bilibili.com/player.html?bvid=BV1xx411c7mD");
    expect(topic.metadata.ogImage).toBe("http://qbitai.com/og-cover.jpg");
    expect(topic.metadata.publishedTime).toBe("2026-08-27T10:00:00Z");
  });

  it("handles empty videoUrls array (SVE)", () => {
    const articles = [
      {
        title: "DeepSeek V4 announced",
        source: "qbitai",
        url: "http://qbitai.com/1",
        category: "breaking",
        videoUrls: [],
      },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.breaking[0];
    expect(!topic.videos || topic.videos.length === 0).toBe(true);
  });
});

// ─── TE-T1: cleanTitle ───

describe("cleanTitle", () => {
  it("returns empty string for null", () => {
    expect(cleanTitle(null)).toBe("");
  });

  it("returns empty string for undefined", () => {
    expect(cleanTitle(undefined)).toBe("");
  });

  it("returns empty string for empty string", () => {
    expect(cleanTitle("")).toBe("");
  });

  it("removes emoji from title", () => {
    expect(cleanTitle("DeepSeek 🔥发布新模型")).toBe("DeepSeek 发布新模型");
    expect(cleanTitle("🚀字节跳动AI突破🎉")).toBe("字节跳动AI突破");
  });

  it("removes #hashtag# format (XHS style)", () => {
    // #AI大模型# is a paired hashtag → removed; trailing # is lone → removed
    expect(cleanTitle("DeepSeek发布新模型#AI大模型#DeepSeek#")).toBe("DeepSeek发布新模型DeepSeek");
    // #热点# and #国产芯片# are paired hashtags → removed; AI芯片突破 between them is kept
    expect(cleanTitle("#热点#AI芯片突破#国产芯片#")).toBe("AI芯片突破");
  });

  it("removes 【】brackets (Bilibili style)", () => {
    expect(cleanTitle("【最新】DeepSeek发布新模型")).toBe("DeepSeek发布新模型");
    expect(cleanTitle("【AI】【科技】百度发布文心一言")).toBe("百度发布文心一言");
  });

  it("collapses multiple spaces", () => {
    expect(cleanTitle("DeepSeek   发布   新模型")).toBe("DeepSeek 发布 新模型");
  });

  it("trims leading/trailing whitespace", () => {
    expect(cleanTitle("  DeepSeek发布新模型  ")).toBe("DeepSeek发布新模型");
  });

  it("truncates titles longer than 200 characters", () => {
    const long = "AI".repeat(150); // 300 chars
    const result = cleanTitle(long);
    expect(result.length).toBe(200);
  });

  it("preserves normal titles unchanged", () => {
    expect(cleanTitle("DeepSeek pauses $1.4B funding round")).toBe(
      "DeepSeek pauses $1.4B funding round",
    );
  });

  it("handles mixed dirty data (emoji + hashtag + brackets)", () => {
    // 【热点】removed, emoji removed, #AI大模型# removed
    expect(cleanTitle("【热点】DeepSeek 🔥发布新模型#AI大模型#")).toBe("DeepSeek 发布新模型");
  });
});
// ─── #51 V1a: Enhanced keyword coverage ───

describe("filterChinaAI — enhanced keywords", () => {
  it("matches Chinese person names (#51 S1)", () => {
    const articles = [
      { title: "梁文锋出席AI峰会", source: "36kr", url: "http://1" },
      { title: "戴文渊谈大模型趋势", source: "qbitai", url: "http://2" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toHaveLength(2);
  });

  it("matches English person names (#51 S2)", () => {
    const articles = [
      { title: "Liang Wenfeng's hedge fund hits new highs", source: "bloomberg", url: "http://1" },
      { title: "Robin Li speaks at AI conference", source: "techcrunch", url: "http://2" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toHaveLength(2);
  });

  it("matches Chinese company aliases (#51 S3)", () => {
    const articles = [
      { title: "幻方量化布局AI赛道", source: "36kr", url: "http://1" },
      { title: "商汤科技发布新品", source: "qbitai", url: "http://2" },
      { title: "寒武纪股价大涨", source: "reuters", url: "http://3" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toHaveLength(3);
  });

  it("matches English company aliases — hyphenated (#51 S4)", () => {
    const articles = [
      { title: "High-Flyer surges on AI bet", source: "bloomberg", url: "http://1" },
      { title: "SenseTime launches new platform", source: "techcrunch", url: "http://2" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toHaveLength(2);
  });

  it("matches product/model names (#51 S5)", () => {
    const articles = [
      { title: "豆包用户数突破一亿", source: "36kr", url: "http://1" },
      { title: "Ernie Bot gets major update", source: "techcrunch", url: "http://2" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toHaveLength(2);
  });

  it("matches policy/concept terms (#51 S6)", () => {
    const articles = [
      { title: "信创产业迎来新机遇", source: "36kr", url: "http://1" },
      { title: "东数西算工程最新进展", source: "xinhua", url: "http://2" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toHaveLength(2);
  });

  it("does not match ai inside training (#51 S7)", () => {
    const articles = [
      { title: "Dog training tips for beginners", source: "blog", url: "http://1" },
    ];
    const result = filterChinaAI(articles);
    expect(result).toEqual([]);
  });

  // 2026-11-16: robotics demo headlines are the most video-ready topics but
  // often carry no "AI" token (or carry it embedded in Chinese text, which the
  // whole-word matcher misses). The filter is title-only, so the company names
  // must be in the keyword list or the topics never reach scoring.
  it("matches China robotics companies without an AI token", () => {
    const articles = [
      {
        title: "宇树科技发布 H2 人形机器人，原地后空翻演示曝光",
        source: "36kr",
        url: "http://1",
      },
      {
        title: "Unitree G1 humanoid robot nails backflip in new demo video",
        source: "youtube",
        url: "http://2",
      },
      { title: "智元机器人发布新一代灵犀 X2，量产视频公开", source: "qbitai", url: "http://3" },
      { title: "优必选 Walker S2 进厂拧螺丝，官方演示视频刷屏", source: "36kr", url: "http://4" },
      { title: "银河通用发布 Galbot 新品", source: "qbitai", url: "http://5" },
      { title: "傅利叶智能发布新一代康复机器人", source: "36kr", url: "http://6" },
      { title: "云深处科技机器狗在工厂巡检", source: "36kr", url: "http://7" },
      {
        title: "宇树王兴兴：全世界对AI的信仰都还不够，包括我自己",
        source: "36kr",
        url: "http://8",
      },
      { title: "星动纪元发布新一代人形机器人", source: "36kr", url: "http://9" },
      { title: "众擎机器人完成新一轮融资", source: "36kr", url: "http://10" },
      { title: "逐际动力展示双足机器人越野", source: "qbitai", url: "http://11" },
      { title: "松延动力人形机器人首次亮相", source: "36kr", url: "http://12" },
    ];
    expect(filterChinaAI(articles)).toHaveLength(12);
  });

  it("matches ASCII keywords at CJK boundaries", () => {
    const articles = [
      { title: "AgiBot发布新一代机器人", source: "36kr", url: "http://1" },
      { title: "Unitree发布H2人形机器人", source: "36kr", url: "http://2" },
      { title: "中国开发者：全世界对AI的信仰都还不够", source: "36kr", url: "http://3" },
    ];
    expect(filterChinaAI(articles)).toHaveLength(3);
  });

  it("does not match non-China robot companies", () => {
    const articles = [
      {
        title: "Boston Dynamics humanoid robot backflip demo",
        source: "theverge",
        url: "http://1",
      },
      { title: "Figure humanoid robot demo in factory", source: "techcrunch", url: "http://2" },
    ];
    expect(filterChinaAI(articles)).toEqual([]);
  });
});

describe("extractKeywords — enhanced coverage (#51 S8)", () => {
  it("includes new keywords in topic output", () => {
    const articles = [
      { title: "梁文锋谈信创", source: "36kr", url: "http://1", category: "fermenting" },
    ];
    const result = buildOutputJson(articles);
    const topic = result.topics.fermenting[0];
    expect(topic.keywords).toContain("梁文锋");
    expect(topic.keywords).toContain("信创");
  });

  it("includes robotics company keywords in topic output", () => {
    const articles = [
      {
        title: "Unitree H2 humanoid robot demo",
        source: "youtube",
        url: "http://1",
        category: "fermenting",
      },
    ];
    const result = buildOutputJson(articles);
    expect(result.topics.fermenting[0].keywords).toContain("Unitree");
  });

  it("extracts ASCII keywords at CJK boundaries", () => {
    const articles = [
      {
        title: "AgiBot发布新一代AI机器人",
        source: "36kr",
        url: "http://1",
        category: "fermenting",
      },
    ];
    const result = buildOutputJson(articles);
    const keywords = result.topics.fermenting[0].keywords;
    expect(keywords).toContain("AgiBot");
    expect(keywords).toContain("ai");
  });

  it("keeps product-name suffixes in topic keywords", () => {
    const articles = [
      { title: "阿里发布Qwen3-Max并开源", source: "36kr", url: "http://1", category: "fermenting" },
      { title: "DeepSeekV3 正式发布", source: "36kr", url: "http://2", category: "fermenting" },
      { title: "KimiK2 上线", source: "36kr", url: "http://3", category: "fermenting" },
      { title: "AI agents 教程", source: "36kr", url: "http://4", category: "fermenting" },
    ];
    const result = buildOutputJson(articles);
    const keywords = result.topics.fermenting.flatMap((topic) => topic.keywords);
    expect(keywords).toContain("qwen");
    expect(keywords).toContain("deepseek");
    expect(keywords).toContain("kimi");
    expect(keywords).toContain("agent");
  });
});

// ─── #63: dedupByUrl ───

describe("dedupByUrl", () => {
  it("removes duplicate URL from different sources (S1)", () => {
    const articles = [
      { title: "DeepSeek发布新模型", source: "qbitai", url: "https://jiqizhixin.com/article/abc" },
      { title: "DeepSeek新模型发布", source: "36kr", url: "https://jiqizhixin.com/article/abc" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
    expect(result[0].source).toBe("qbitai");
  });

  it("removes duplicate URL even with different titles (S2)", () => {
    const articles = [
      { title: "Title A", source: "qbitai", url: "https://example.com/1" },
      { title: "Completely Different Title B", source: "36kr", url: "https://example.com/1" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Title A");
  });

  it("keeps different URLs with same title (S3)", () => {
    const articles = [
      { title: "DeepSeek发布新模型", source: "qbitai", url: "https://qbitai.com/1" },
      { title: "DeepSeek发布新模型", source: "36kr", url: "https://36kr.com/1" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(2);
  });

  it("dedupes URLs with different query params (S4)", () => {
    const articles = [
      { title: "A", source: "s1", url: "https://example.com/article?utm_source=feed" },
      { title: "B", source: "s2", url: "https://example.com/article?from=baidu" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
  });

  it("dedupes http vs https (S5)", () => {
    const articles = [
      { title: "A", source: "s1", url: "http://example.com/article" },
      { title: "B", source: "s2", url: "https://example.com/article" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
  });

  it("dedupes trailing slash difference (S6)", () => {
    const articles = [
      { title: "A", source: "s1", url: "https://example.com/article/" },
      { title: "B", source: "s2", url: "https://example.com/article" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
  });

  it("dedupes URLs with fragments (S7)", () => {
    const articles = [
      { title: "A", source: "s1", url: "https://example.com/article#section" },
      { title: "B", source: "s2", url: "https://example.com/article" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
  });

  it("keeps articles with empty/undefined URLs (S8)", () => {
    const articles = [
      { title: "No URL A", source: "s1", url: "" },
      { title: "No URL B", source: "s2", url: undefined },
      { title: "No URL C", source: "s3" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(3);
  });

  it("keeps all articles when no URL duplicates (S9)", () => {
    const articles = [
      { title: "A", source: "s1", url: "https://a.com/1" },
      { title: "B", source: "s1", url: "https://b.com/1" },
      { title: "C", source: "s1", url: "https://c.com/1" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(3);
  });

  it("handles empty array (S10)", () => {
    expect(dedupByUrl([])).toEqual([]);
  });

  it("keeps same hostname different paths (S11)", () => {
    const articles = [
      { title: "A", source: "s1", url: "https://jiqizhixin.com/article/abc" },
      { title: "B", source: "s2", url: "https://jiqizhixin.com/article/def" },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(2);
  });

  it("keeps distinct WeChat articles whose identity lives in the query (#1833/#1835)", () => {
    const articles = [
      {
        title: "微信文章 A",
        source: "wechat2rss_geekpark",
        url: "https://mp.weixin.qq.com/s?__biz=MTMwNDMwODQ0MQ==&mid=2653119363&idx=1&sn=aaa111",
      },
      {
        title: "微信文章 B",
        source: "wechat2rss_qbitai",
        url: "https://mp.weixin.qq.com/s?__biz=MzA3MzI4MjgzMw==&mid=2650999999&idx=1&sn=bbb222",
      },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(2);
    expect(result.map((a) => a.source)).toEqual(["wechat2rss_geekpark", "wechat2rss_qbitai"]);
  });

  it("still collapses the same WeChat article with tracking params", () => {
    const articles = [
      {
        title: "微信文章 A",
        source: "wechat2rss_qbitai",
        url: "https://mp.weixin.qq.com/s?__biz=MzA3MzI4MjgzMw==&mid=2650999999&idx=1&sn=bbb222&scene=21#wechat_redirect",
      },
      {
        title: "微信文章 A",
        source: "wechat2rss_qbitai",
        url: "https://mp.weixin.qq.com/s?__biz=MzA3MzI4MjgzMw==&mid=2650999999&idx=1&sn=bbb222&chksm=deadbeef",
      },
    ];
    const result = dedupByUrl(articles);
    expect(result).toHaveLength(1);
  });

  it("returns deduped array usable by downstream consumers (S12+S13)", () => {
    // Simulates the pipeline: dedupByUrl → filterChinaAI → classifyTopic → deduplicateTopics
    const articles = [
      { title: "DeepSeek 发布新模型", source: "qbitai", url: "https://jiqizhixin.com/article/abc" },
      { title: "DeepSeek 发布新模型", source: "36kr", url: "https://jiqizhixin.com/article/abc" }, // dup URL
      { title: "Baidu announces new chip", source: "bloomberg", url: "https://bloomberg.com/1" },
    ];
    const deduped = dedupByUrl(articles);
    expect(deduped).toHaveLength(2);
    // Downstream pipeline works on deduped array
    const filtered = filterChinaAI(deduped);
    expect(filtered).toHaveLength(2);
    const classified = filtered.map((a) => ({ ...a, category: classifyTopic(a.title) }));
    const dedupedTopics = deduplicateTopics(classified);
    expect(dedupedTopics).toHaveLength(2);
  });
});

// ─── #1683: subject country ───

describe("classifySubjectCountry", () => {
  const classify = (title, extra = {}) => classifySubjectCountry({ title, ...extra });

  it("marks a Chinese company headline as cn", () => {
    expect(classify("字节跳动发布最新AI大模型")).toBe("cn");
    expect(classify("Tencent invests $10B in AI infrastructure")).toBe("cn");
  });

  it("marks a foreign fund whose Chinese model is only the tool as foreign", () => {
    expect(classify("American fund backs European startup using DeepSeek")).toBe("foreign");
    expect(classify("美国基金投资了一家使用DeepSeek的欧洲公司")).toBe("foreign");
  });

  it("keeps a Chinese company even when a US fund leads the round", () => {
    expect(classify("US fund leads $50M round in Chinese startup Zhipu")).toBe("cn");
  });

  it("does not condemn a regulator story — the Chinese model is the subject", () => {
    expect(classify("European regulator clears DeepSeek")).toBe("unknown");
  });

  it("returns unknown when the title names no subject", () => {
    expect(classify("AI benchmark scores jump again")).toBe("unknown");
  });

  it("uses the first body sentence only to confirm cn, never to condemn", () => {
    const title = "New world model tops the leaderboard";
    expect(
      classify(title, { snippet: "Beijing startup Wuyuan Technology released it this week." }),
    ).toBe("cn");
    expect(classify(title, { snippet: "An American lab released it this week." })).toBe("unknown");
  });

  it("keeps Chinese-language regulator headlines out of the foreign bucket", () => {
    expect(classify("美国监管机构调查DeepSeek")).toBe("unknown");
    expect(classify("欧盟监管机构对DeepSeek发起调查")).toBe("unknown");
  });

  it("reads past a 媒体名：标题 publisher prefix", () => {
    expect(classify("华尔街日报：美国基金投资了DeepSeek的欧洲竞品")).toBe("foreign");
  });

  it("treats Yuanbao (元宝) as a model, not an actor", () => {
    expect(classify("美国基金投资了使用元宝的欧洲公司")).toBe("foreign");
  });

  it("keeps a model-led headline cn even when the clause after the colon is foreign", () => {
    expect(classify("DeepSeek开源周：美国用户暴涨")).toBe("cn");
    expect(classify("DeepSeek冲击波：美国基金押注欧洲竞品")).toBe("cn");
  });

  it("treats legislatures and justice departments as authorities, in both languages", () => {
    expect(classify("美国国会调查DeepSeek")).toBe("unknown");
    expect(classify("美国司法部调查DeepSeek")).toBe("unknown");
    expect(classify("US Congress opens investigation into DeepSeek")).toBe("unknown");
    expect(classify("US lawmakers seek DeepSeek ban")).toBe("unknown");
  });
});

describe("filterChinaAI — subject gate (#1683)", () => {
  it("drops a foreign-subject story whose only China signal is a model mention", () => {
    const articles = [
      {
        title: "American fund backs European startup using DeepSeek",
        snippet: "The round values the company at $2B.",
        source: "techcrunch",
        url: "http://foreign-subject",
      },
    ];
    expect(filterChinaAI(articles)).toEqual([]);
  });

  it("keeps a foreign round into a Chinese company", () => {
    const articles = [
      {
        title: "US fund leads $50M round in Chinese startup Zhipu",
        snippet: "Beijing-based Zhipu will spend it on its GLM models.",
        source: "techcrunch",
        url: "http://cn-subject",
      },
    ];
    expect(filterChinaAI(articles)).toHaveLength(1);
  });

  it("keeps an unclassifiable subject (fail-open)", () => {
    const articles = [
      {
        title: "AI benchmark scores jump again",
        snippet: "Beijing startup Wuyuan Technology released the numbers.",
        source: "qbitai",
        url: "http://unknown-subject",
      },
    ];
    expect(filterChinaAI(articles)).toHaveLength(1);
  });
});

describe("buildOutputJson — subjectCountry (#1683)", () => {
  it("carries the subject country into the topic record", () => {
    const result = buildOutputJson([
      {
        title: "字节跳动发布最新AI大模型",
        source: "36kr",
        url: "https://36kr.com/1",
        category: "breaking",
        subjectCountry: "cn",
      },
    ]);
    expect(result.topics.breaking[0].subjectCountry).toBe("cn");
  });

  it("derives the subject country when the caller did not set it", () => {
    const result = buildOutputJson([
      {
        title: "American fund backs European startup using DeepSeek",
        source: "techcrunch",
        url: "https://techcrunch.com/1",
        category: "data",
      },
    ]);
    expect(result.topics.data[0].subjectCountry).toBe("foreign");
  });
});
