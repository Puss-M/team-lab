import Link from "next/link";
import { notFound } from "next/navigation";
import { getPostBySlug } from "@/lib/mdx";
import { stamp } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const doc = await getPostBySlug(slug, "internal");
  return { title: doc ? doc.meta.title : "文档" };
}

export default async function LibraryDocPage({ params }: Props) {
  const { slug } = await params;
  const doc = await getPostBySlug(slug, "internal");

  if (!doc) notFound();

  const { meta, content } = doc;

  return (
    <article className="max-w-[760px]">
      <nav aria-label="面包屑" className="label flex items-center gap-2">
        <Link href="/internal/docs" className="link-quiet">
          资料
        </Link>
        <span aria-hidden="true">/</span>
        <span>文档</span>
      </nav>

      <header className="mt-6 border-b border-ink pb-6">
        <h1 className="display-cn text-[clamp(1.9rem,3.6vw,2.75rem)] leading-[1.35] text-ink">
          {meta.title}
        </h1>
        {meta.description ? (
          <p className="mt-3 max-w-[560px] text-[14px] leading-[1.9] text-ink-2">
            {meta.description}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-baseline gap-4">
          <time className="label" dateTime={meta.date}>
            {meta.date ? stamp(meta.date) : "—"}
          </time>
          <span className="label">内部资料</span>
        </div>
      </header>

      <div className="article mt-8">{content}</div>

      <footer className="mt-12 flex flex-wrap items-baseline justify-between gap-3 border-t border-rule pt-5">
        <span className="font-mono text-[10.5px] text-red">内部资料 · 请勿外传</span>
        <Link href="/internal/docs" className="link-quiet text-[13px]">
          返回目录
        </Link>
      </footer>
    </article>
  );
}
