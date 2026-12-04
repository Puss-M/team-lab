/**
 * Feed topics. Kept out of the server-only store so client components can
 * import the list without pulling the filesystem backend into the bundle.
 */
export const topics = [
  { slug: "research", cn: "研究", en: "Research" },
  { slug: "paper", cn: "读论文", en: "Papers" },
  { slug: "build", cn: "在做的东西", en: "Building" },
  { slug: "club", cn: "社团事务", en: "Club" },
  { slug: "life", cn: "日常", en: "Life" },
] as const;

export type TopicSlug = (typeof topics)[number]["slug"];

export const isTopic = (value: string): value is TopicSlug =>
  topics.some((topic) => topic.slug === value);
