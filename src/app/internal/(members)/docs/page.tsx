import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts } from "@/lib/mdx";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "内部资料" };

export default async function LibraryPage() {
  const docs = await getAllPosts("internal");

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Library</p>
        <h1 className="wb-title">内部资料</h1>
        <p className="wb-lede">
          入职、规范、排期，以及成员整理的研究笔记。这些内容只在邀请制空间内可见。
        </p>
      </header>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">文档</h2>
          <span className="wb-quiet">{docs.length} 份</span>
        </div>

        {docs.length === 0 ? (
          <p className="wb-empty">还没有可读的文档。</p>
        ) : (
          <ul>
            {docs.map((doc) => (
              <li key={doc.slug} className="border-b border-rule">
                <Link href={`/internal/docs/${doc.slug}`} className="group block py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="text-[14px] leading-snug text-ink group-hover:text-red">
                      {doc.title}
                    </h3>
                    <span className="wb-quiet">
                      {doc.tags?.[0] || "Document"} ·{" "}
                      {doc.date ? stamp(doc.date) : "—"}
                    </span>
                  </div>
                  {doc.description ? (
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-3">
                      {doc.description}
                    </p>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">写新东西</h2>
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-ink-2">
          资料是代码仓库里的 Markdown 文件，需要提交到{" "}
          <code className="border border-rule bg-paper-2 px-1 font-mono text-[11px]">
            content/private/docs/
          </code>
          。成员写的经验复盘不用走这一步，直接在这里写：
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/internal/experiences" className="wb-btn wb-btn-solid wb-btn-sm">
            写经验帖
          </Link>
          <Link href="/blog" className="wb-btn wb-btn-quiet wb-btn-sm">
            看公开日志
          </Link>
        </div>
      </section>
    </div>
  );
}
