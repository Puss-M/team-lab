import Link from "next/link";
import type { Metadata } from "next";
import { getAllPosts } from "@/lib/mdx";
import { stamp } from "@/lib/format";
import Mark from "@/components/brand/Mark";

export const metadata: Metadata = {
  title: "日志",
  description: "Swift Coding Club 的公开日志：技术分享、论文复现与项目复盘。",
};

export default async function BlogPage() {
  const posts = await getAllPosts();
  const [lead, ...rest] = posts;

  return (
    <div>
      <header className="border-b border-rule">
        <div className="container-page grid gap-8 py-14 md:grid-cols-12 md:py-20">
          <div className="md:col-span-7">
            <div className="flex items-center gap-2.5">
              <Mark size={7} />
              <p className="label">日志 · Journal</p>
            </div>
            <h1 className="display-cn mt-6 text-[clamp(2.6rem,5vw,4rem)] text-ink">
              公开的笔记
            </h1>
            <p className="mt-5 max-w-[500px] text-[14.5px] leading-[1.9] text-ink-2">
              技术分享、论文复现与项目复盘。写作是社团工作的一部分：
              把做过的事讲清楚，才算真的做完。
            </p>
          </div>
          <div className="flex items-end md:col-span-4 md:col-start-9 md:justify-end">
            <div className="md:text-right">
              <p className="label">共 {posts.length} 篇</p>
              <p className="label mt-1">按时间倒序</p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page py-12 md:py-16">
        {lead ? (
          <article className="grid gap-8 border-b border-rule pb-10 md:grid-cols-12 md:gap-6">
            <div className="md:col-span-8">
              <Link href={`/blog/${lead.slug}`} className="group block">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <time className="label" dateTime={lead.date}>
                    {stamp(lead.date)}
                  </time>
                  <span className="label">最新</span>
                </div>
                <h2 className="display-cn mt-4 text-[clamp(1.8rem,3.4vw,2.75rem)] leading-[1.32] text-ink transition-colors group-hover:text-red">
                  {lead.title}
                </h2>
                {lead.description ? (
                  <p className="mt-3 max-w-[600px] text-[14.5px] leading-[1.9] text-ink-2">
                    {lead.description}
                  </p>
                ) : null}
                <span className="mt-4 inline-block font-mono text-[11px] text-ink-3 transition-colors group-hover:text-red">
                  阅读全文
                </span>
              </Link>
            </div>

            <div className="md:col-span-3 md:col-start-10">
              <dl className="border-t border-rule pt-3">
                <div className="flex items-baseline justify-between gap-4 py-2">
                  <dt className="label">作者</dt>
                  <dd className="text-[13px] text-ink-2">
                    {lead.authors?.join(" / ") || "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 border-t border-rule py-2">
                  <dt className="label">标签</dt>
                  <dd className="text-right font-mono text-[10.5px] text-ink-2">
                    {lead.tags?.join(" / ") || "—"}
                  </dd>
                </div>
              </dl>
            </div>
          </article>
        ) : (
          <p className="py-10 text-[14px] text-ink-3">暂无公开日志。</p>
        )}

        {rest.length > 0 ? (
          <ul className="border-t border-rule">
            {rest.map((post) => (
              <li key={post.slug} className="border-b border-rule">
                <Link
                  href={`/blog/${post.slug}`}
                  className="group grid gap-x-4 gap-y-2 py-6 md:grid-cols-12 md:items-baseline"
                >
                  <time className="label md:col-span-2" dateTime={post.date}>
                    {stamp(post.date)}
                  </time>
                  <div className="md:col-span-7">
                    <h3 className="text-[17px] font-medium leading-snug text-ink transition-colors group-hover:text-red">
                      {post.title}
                    </h3>
                    {post.description ? (
                      <p className="mt-1 line-clamp-1 text-[13px] leading-relaxed text-ink-3">
                        {post.description}
                      </p>
                    ) : null}
                  </div>
                  <span className="label md:col-span-2">
                    {post.authors?.join(" / ") || "—"}
                  </span>
                  <span className="label md:col-span-1 md:text-right">
                    {post.tags?.[0] || "—"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
