import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/members/Avatar";
import Prose from "@/components/members/Prose";
import ExperienceEditor from "@/components/members/ExperienceEditor";
import { currentMember } from "@/lib/members/session";
import { findExperience, listExperiences } from "@/lib/members/store";
import {
  archiveExperienceAction,
  verifyExperienceAction,
} from "@/lib/members/actions";
import { readingMinutes } from "@/lib/members/markdown";
import { ageInDays } from "@/lib/members/clock";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "经验" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ new?: string }>;
};

export default async function ExperiencePage({ params, searchParams }: Props) {
  const viewer = await currentMember();
  if (!viewer) return null;

  const { id } = await params;
  const { new: justCreated } = await searchParams;
  const item = await findExperience(id);
  if (!item) notFound();

  const isAuthor = item.author.id === viewer.id;
  const related = (await listExperiences({ kind: item.kind }))
    .filter((row) => row.id !== item.id)
    .slice(0, 3);
  const age = ageInDays(item.verifiedAt);
  const stale = age > 540;

  return (
    <article className="max-w-[720px]">
      {justCreated ? (
        <p className="mb-4 border-l-2 border-red pl-3 text-[12.5px] leading-relaxed text-ink-2">
          已发布。这篇会出现在经验列表、去向页和作者的主页上。
        </p>
      ) : null}

      <nav aria-label="面包屑" className="wb-eyebrow flex items-center gap-1.5">
        <Link href="/internal/experiences" className="hover:text-red">
          经验
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{item.kind}</span>
      </nav>

      <header className="mt-3 border-b border-ink pb-4">
        <h1 className="wb-title mt-0">{item.title}</h1>
        <p className="wb-row-meta mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span>{item.year}</span>
          {item.school ? <span>· {item.school}</span> : null}
          {item.company ? <span>· {item.company}</span> : null}
          {item.result ? <span className="text-red">· {item.result}</span> : null}
          <span>· {readingMinutes(item.body)} 分钟</span>
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Avatar name={item.author.name} src={item.author.avatar} size={24} />
          <Link
            href={`/internal/members/${item.author.id}`}
            className="text-[12.5px] text-ink hover:text-red"
          >
            {item.author.name}
          </Link>
          {item.author.cohort ? (
            <span className="font-mono text-[9.5px] text-ink-3">
              {item.author.cohort} 届
            </span>
          ) : null}
          <span className="wb-quiet">· 写于 {stamp(item.createdAt)}</span>
        </div>

        {stale ? (
          <p className="mt-3 border-l-2 border-rule-strong pl-3 text-[11.5px] leading-relaxed text-ink-3">
            这篇最后一次确认是 {stamp(item.verifiedAt)}，可能已经过期。
            {isAuthor ? "如果内容仍然准确，点下面的「仍然有效」。" : ""}
          </p>
        ) : null}
      </header>

      <div className="mt-5">
        <Prose source={item.body} />
      </div>

      {item.tags.length > 0 ? (
        <ul className="mt-5 flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <li key={tag} className="wb-tag wb-tag-quiet">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}

      <footer className="mt-7 flex flex-wrap items-center gap-2 border-t border-rule pt-4">
        <Link href={`/internal/members/${item.author.id}`} className="wb-btn wb-btn-solid wb-btn-sm">
          向 {item.author.name} 请教
        </Link>
        {isAuthor ? (
          <form action={verifyExperienceAction}>
            <input type="hidden" name="id" value={item.id} />
            <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
              仍然有效
            </button>
          </form>
        ) : null}
        {isAuthor ? (
          <form action={archiveExperienceAction}>
            <input type="hidden" name="id" value={item.id} />
            <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
              归档
            </button>
          </form>
        ) : null}
        <Link href="/internal/experiences" className="wb-btn wb-btn-quiet wb-btn-sm">
          返回经验列表
        </Link>
      </footer>

      {isAuthor ? (
        <ExperienceEditor
          id={item.id}
          title={item.title}
          body={item.body}
          result={item.result}
          year={item.year}
          tags={item.tags}
        />
      ) : null}

      {related.length > 0 ? (
        <section className="mt-8">
          <h2 className="wb-section-title">同类经验</h2>
          <ul className="mt-2 border-t border-rule">
            {related.map((row) => (
              <li key={row.id} className="border-b border-rule">
                <Link
                  href={`/internal/experiences/${row.id}`}
                  className="flex items-baseline justify-between gap-3 py-2.5 text-[13px] text-ink-2 hover:text-red"
                >
                  <span className="min-w-0 truncate">{row.title}</span>
                  <span className="shrink-0 font-mono text-[9.5px] text-ink-3">
                    {row.author.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
