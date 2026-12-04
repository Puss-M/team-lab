export const site = {
  name: "Swift Coding Club",
  notes: "研究通讯 / Research Notes",
  org: "西南财经大学 AI × 量化交易社区",
  description:
    "西南财经大学 AI 与量化交易社区。我们写代码，也写研究：因子挖掘、回测系统、LLM 工作流，以及把过程写下来的日志。",
  email: "club@gofintech.cn",
  est: 2023,
  location: "成都 · Chengdu",
  source: "https://github.com/Puss-M/team-lab",
};

export const nav = [
  { href: "/#research", cn: "研究", en: "Research" },
  { href: "/blog", cn: "日志", en: "Journal" },
  { href: "/#destinations", cn: "去向", en: "Where we are" },
  { href: "/join", cn: "加入", en: "Join" },
];

export type Project = {
  title: string;
  cn: string;
  description: string;
  stack: string[];
  kind: { en: string; cn: string };
  note?: { href: string; label: string };
};

export const projects: Project[] = [
  {
    title: "AlphaLens",
    cn: "因子挖掘与可视化平台",
    description:
      "从行情与财务数据中挖掘 Alpha 因子，用可交互的图表检验因子在不同时间截面上的稳定性。",
    stack: ["Python", "React", "D3"],
    kind: { en: "Platform", cn: "研究平台" },
    note: { href: "/blog/project-showcase-alpha", label: "项目笔记" },
  },
  {
    title: "BettaFish",
    cn: "逐笔回测系统",
    description:
      "基于逐笔行情的回测引擎：Rust 处理数据管道，ClickHouse 存储，Python 编写策略。",
    stack: ["Rust", "Python", "ClickHouse"],
    kind: { en: "Systems", cn: "交易系统" },
  },
  {
    title: "Digital Garden",
    cn: "研究知识图谱",
    description:
      "把读书笔记、研报与讨论连成一张可检索的图，让社团的阅读沉淀下来。",
    stack: ["Next.js", "Neo4j"],
    kind: { en: "Knowledge", cn: "知识工具" },
  },
  {
    title: "Agent Smith",
    cn: "自主研究工作流",
    description:
      "把文献检索、数据拉取与报告撰写串成一条可复现的 LLM 工作流，服务于日常研究。",
    stack: ["LangChain", "OpenAI"],
    kind: { en: "Experiments", cn: "研究实验" },
  },
];

/**
 * Titles only, from the member archive. The documents themselves are gated
 * behind the GitHub organization check — see /internal.
 */
export const archiveDocs = [
  { title: "新成员入职指南", type: "Onboarding", date: "2024-12-15" },
  { title: "项目开发规范", type: "Guidelines", date: "2024-12-10" },
  { title: "投稿与贡献指南", type: "Contributing", date: "2024-01-01" },
  { title: "内部知识库导览", type: "Introduction", date: "2024-01-01" },
  { title: "项目管理规范", type: "PM Guide", date: "—" },
  { title: "资源排期", type: "Schedule", date: "—" },
];
