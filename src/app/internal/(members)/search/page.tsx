import type { Metadata } from "next";
import Link from "next/link";
import { search } from "@/lib/members/store";
import { getAllPosts } from "@/lib/mdx";

export const metadata: Metadata = { title: "搜索" };

const kindLabel: Record<string, string> = {
  post: "动态",
  member: "成员",
  project: "项目",
  resource: "资源",
  event: "活动",
  doc: "文档",
};

type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  const [hits, docs] = query
    ? await Promise.all([
        search(query),
        getAllPosts("internal").then((posts) =>
          posts.filter(
            (post) =>
              post.title.toLowerCase().includes(query.toLowerCase()) ||
              (post.description ?? "").toLowerCase().includes(query.toLowerCase())
          )
        ),
      ])
    : [[], []];

  const docHits = docs.map((doc) => ({
    kind: "doc" as const,
    title: doc.title,
    snippet: doc.description,
    href: `/internal/docs/${doc.slug}`,
  }));

  const all = [...hits, ...docHits];

  return (
    <div className="max-w-[720px]">
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Search</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          搜索
        </h1>

        <form action="/internal/search" className="mt-6">
          <div className="flex items-baseline gap-3">
            <label htmlFor="q" className="sr-only">
              搜索关键词
            </label>
            <input
              id="q"
              name="q"
              defaultValue={query}
              autoFocus
              placeholder="搜动态、成员、项目、资源、文档"
              className="min-w-0 flex-1 border-0 border-b border-rule-strong bg-transparent py-2 text-[16px] text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none"
            />
            <button type="submit" className="btn btn-solid btn-sm">
              搜索
            </button>
          </div>
        </form>
      </header>

      <div className="mt-8">
        {!query ? (
          <p className="text-[13.5px] leading-relaxed text-ink-3">
            输入关键词开始。搜索范围是实验室内部的内容，不会索引公开日志以外的外部信息。
          </p>
        ) : all.length === 0 ? (
          <p className="text-[14px] leading-[1.9] text-ink-2">
            没有找到「{query}」相关的内容。
          </p>
        ) : (
          <>
            <p className="label">{all.length} 条结果</p>
            <ul className="mt-3">
              {all.map((hit, index) => (
                <li key={`${hit.href}-${index}`} className="border-b border-rule py-4">
                  <Link href={hit.href} className="group block">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[10px] text-red">
                        {kindLabel[hit.kind] ?? hit.kind}
                      </span>
                      <span className="text-[15px] text-ink transition-colors group-hover:text-red">
                        {hit.title}
                      </span>
                    </div>
                    {hit.snippet ? (
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-3">
                        {hit.snippet}
                      </p>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
