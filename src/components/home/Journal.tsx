import Link from "next/link";
import type { PostMeta } from "@/lib/mdx";
import { stamp } from "@/lib/format";
import Section from "./Section";

export default function Journal({ posts }: { posts: PostMeta[] }) {
  const lead = posts[0];
  const rest = posts.slice(1, 4);

  return (
    <Section
      id="journal"
      cn="日志"
      en="Journal"
      note="阅读、复现与踩坑记录。公开的部分都在这里。"
    >
      {!lead ? (
        <p className="border-t border-rule py-8 text-[14px] text-ink-3">
          暂无公开日志。
        </p>
      ) : (
        <>
          <article className="border-t border-ink pt-6">
            <Link
              href={`/blog/${lead.slug}`}
              aria-label={lead.title}
              className="group block"
            >
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <time className="label" dateTime={lead.date}>
                  {stamp(lead.date)}
                </time>
                {lead.tags?.[0] ? (
                  <span className="label">{lead.tags[0]}</span>
                ) : null}
                {lead.authors?.[0] ? (
                  <span className="label">{lead.authors[0]}</span>
                ) : null}
              </div>
              <h3 className="display-cn mt-4 max-w-[640px] text-[clamp(1.7rem,3vw,2.5rem)] leading-[1.32] text-ink transition-colors group-hover:text-red">
                {lead.title}
              </h3>
              {lead.description ? (
                <p className="mt-3 max-w-[600px] text-[14.5px] leading-[1.9] text-ink-2">
                  {lead.description}
                </p>
              ) : null}
              <span className="mt-4 inline-block font-mono text-[11px] text-ink-3 transition-colors group-hover:text-red">
                阅读全文
              </span>
            </Link>
          </article>

          <ul className="mt-10 border-t border-rule">
            {rest.map((post) => (
              <li key={post.slug} className="border-b border-rule">
                <Link
                  href={`/blog/${post.slug}`}
                  className="group grid grid-cols-[92px_1fr] items-baseline gap-x-4 gap-y-1 py-4 sm:grid-cols-[100px_1fr_auto]"
                >
                  <time className="label" dateTime={post.date}>
                    {stamp(post.date)}
                  </time>
                  <span className="text-[15px] leading-relaxed text-ink transition-colors group-hover:text-red">
                    {post.title}
                  </span>
                  {post.tags?.[0] ? (
                    <span className="label hidden sm:block">{post.tags[0]}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-7">
        <Link href="/blog" className="link-quiet inline-flex items-baseline gap-2 text-[13px]">
          全部日志
          <span className="font-mono text-[10px] text-ink-3">All entries</span>
        </Link>
      </div>
    </Section>
  );
}
