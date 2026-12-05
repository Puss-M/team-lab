import type { Metadata } from "next";
import Link from "next/link";
import { search } from "@/lib/members/store";
import { getAllPosts } from "@/lib/mdx";
import { currentMember } from "@/lib/members/session";
import { tokenise, matchesAll } from "@/lib/members/search-tokens";

export const metadata: Metadata = { title: "搜索" };

const kindLabel: Record<string, string> = {
  post: "动态",
  member: "成员",
  project: "项目",
  resource: "资源",
  event: "活动",
  experience: "经验",
  doc: "资料",
};

type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) return null;

  const { q } = await searchParams;
  const query = (q ?? "").trim();

  // Reuse the same tokenising as the store search, so "maryland 金工" behaves
  // the same whether it matches a member or a document.
  const terms = tokenise(query);
  const [hits, docs] = query
    ? await Promise.all([
        search(query),
        getAllPosts("internal").then((posts) =>
          posts.filter((post) =>
            matchesAll(
              [post.title, post.description, ...(post.tags ?? [])]
                .filter(Boolean)
                .join(" "),
              terms
            )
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

  /** Grouping by kind makes a mixed result list scannable. */
  const grouped = all.reduce<Record<string, typeof all>>((acc, hit) => {
    (acc[hit.kind] ??= []).push(hit);
    return acc;
  }, {});

  return (
    <div className="max-w-[720px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Search</p>
        <h1 className="wb-title">搜索</h1>

        <form action="/internal/search" className="mt-3">
          <div className="flex items-center gap-2">
            <input
              name="q"
              defaultValue={query}
              autoFocus
              placeholder="搜人、动态、经验、项目、资料…"
              aria-label="搜索关键词"
              className="wb-input"
            />
            <button type="submit" className="wb-btn wb-btn-solid wb-btn-sm shrink-0">
              搜索
            </button>
          </div>
        </form>
      </header>

      <div className="mt-4">
        {!query ? (
          <p className="wb-hint">
            输入关键词开始。搜索范围是实验室内部的内容，包括成员档案、动态、经验帖和项目。
          </p>
        ) : all.length === 0 ? (
          <p className="wb-empty">
            没有找到「{query}」相关的内容。
            <Link href="/internal/members" className="link-red mx-1">
              直接去找人
            </Link>
            。
          </p>
        ) : (
          <>
            <p className="wb-quiet">{all.length} 条结果</p>
            {Object.entries(grouped).map(([kind, rows]) => (
              <section key={kind} className="mt-3">
                <div className="wb-section-head">
                  <h2 className="wb-section-title">{kindLabel[kind] ?? kind}</h2>
                  <span className="wb-quiet">{rows.length}</span>
                </div>
                <ul>
                  {rows.map((hit, index) => (
                    <li key={`${hit.href}-${index}`} className="border-b border-rule">
                      <Link href={hit.href} className="group block py-2.5">
                        <span className="block text-[13.5px] text-ink group-hover:text-red">
                          {hit.title}
                        </span>
                        {hit.snippet ? (
                          <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-relaxed text-ink-3">
                            {hit.snippet}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
