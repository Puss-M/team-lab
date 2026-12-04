import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts } from "@/lib/mdx";
import { stamp } from "@/lib/format";
import { archiveDocs } from "@/lib/site";

export const metadata: Metadata = { title: "内部资料" };

export default async function LibraryPage() {
  const docs = await getAllPosts("internal");

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Library</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          内部资料
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          入职、规范、排期，以及实验室成员整理的研究笔记。这些内容只在邀请制空间内可见。
        </p>
      </header>

      <section aria-labelledby="docs-title" className="mt-9">
        <div className="flex items-baseline justify-between border-b border-rule pb-2.5">
          <h2 id="docs-title" className="label">
            文档
          </h2>
          <span className="label">{docs.length} 份</span>
        </div>

        <ul>
          {docs.map((doc) => (
            <li key={doc.slug} className="border-b border-rule">
              <Link
                href={`/internal/docs/${doc.slug}`}
                className="group grid gap-x-4 gap-y-2 py-5 md:grid-cols-12 md:items-baseline"
              >
                <div className="md:col-span-7">
                  <h3 className="font-display text-[20px] leading-snug text-ink transition-colors group-hover:text-red">
                    {doc.title}
                  </h3>
                  {doc.description ? (
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-3">
                      {doc.description}
                    </p>
                  ) : null}
                </div>
                <span className="label md:col-span-3">
                  {doc.tags?.[0] || "Document"}
                </span>
                <time className="label md:col-span-2 md:text-right" dateTime={doc.date}>
                  {doc.date ? stamp(doc.date) : "—"}
                </time>
              </Link>
            </li>
          ))}
        </ul>

        {docs.length === 0 ? (
          <p className="py-8 text-[13.5px] text-ink-3">还没有可读的文档。</p>
        ) : null}
      </section>

      <section className="mt-12 border-t border-rule pt-6">
        <h2 className="label">公开日志</h2>
        <p className="mt-3 max-w-[520px] text-[14px] leading-[1.9] text-ink-2">
          对外的技术分享与项目复盘写在公开日志里，随时可以给外部的同学看。
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/blog" className="btn btn-line btn-sm">
            打开公开日志
          </Link>
          <Link href="/internal" className="btn btn-line btn-sm">
            回到成员地图
          </Link>
        </div>
        <p className="mt-6 label">
          公开文章与内部文档分区管理：{archiveDocs.length} 份内部文档在上方。
        </p>
      </section>
    </div>
  );
}
