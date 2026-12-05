import { getAllPosts, getPostBySlug } from "@/lib/mdx";
import { stamp } from "@/lib/format";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const posts = await getAllPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "日志" };
  return {
    title: post.meta.title,
    description: post.meta.description,
    openGraph: {
      title: post.meta.title,
      description: post.meta.description,
      type: "article",
      publishedTime: post.meta.date,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const { meta, content } = post;

  return (
    <article className="container-narrow pb-16 pt-10 md:pt-14">
      <nav aria-label="面包屑" className="label flex items-center gap-2">
        <Link href="/blog" className="link-quiet">
          日志
        </Link>
        <span aria-hidden="true">/</span>
        <span>{meta.tags?.[0] || "Journal"}</span>
      </nav>

      <header className="mt-8 border-b border-ink pb-8">
        <h1 className="display-cn text-[clamp(2rem,4.2vw,3.25rem)] leading-[1.35] text-ink [text-wrap:normal]">
          {meta.title}
        </h1>
        {meta.description ? (
          <p className="mt-5 max-w-[620px] text-[15px] leading-[1.9] text-ink-2">
            {meta.description}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <time className="label" dateTime={meta.date}>
            {stamp(meta.date)}
          </time>
          {meta.authors?.length ? (
            <span className="label">{meta.authors.join(" / ")}</span>
          ) : null}
          {meta.tags?.length ? (
            <span className="label">{meta.tags.join(" / ")}</span>
          ) : null}
        </div>
      </header>

      <div className="article mt-10">{content}</div>

      <aside className="mt-14 flex flex-col gap-5 border-t border-ink pt-6 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-[380px] text-[13px] leading-[1.85] text-ink-3">
          这篇笔记来自社团的日常研究。想一起做，欢迎申请加入。
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/blog" className="btn btn-line btn-sm">
            返回日志
          </Link>
          <Link href="/join" className="btn btn-solid btn-sm">
            申请加入
          </Link>
        </div>
      </aside>
    </article>
  );
}
