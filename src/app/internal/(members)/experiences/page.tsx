import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/members/Avatar";
import ExperienceForm from "@/components/members/ExperienceForm";
import { currentMember } from "@/lib/members/session";
import { experienceKinds, listExperiences } from "@/lib/members/store";
import { stamp } from "@/lib/format";
import { ageInDays } from "@/lib/members/clock";

export const metadata: Metadata = { title: "经验" };

type Props = {
  searchParams: Promise<{
    kind?: string;
    q?: string;
    /** Pre-seeded from an answered ask, so a good answer is not wasted. */
    draftTitle?: string;
    draftBody?: string;
  }>;
};

/** 18 months: beyond this, application advice is usually out of date. */
const STALE_DAYS = 540;

export default async function ExperiencesPage({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) return null;

  const { kind, q, draftTitle, draftBody } = await searchParams;
  const rows = await listExperiences({ kind, query: q });
  const all = await listExperiences();
  const schools = [
    ...new Set(all.map((item) => item.school).filter(Boolean) as string[]),
  ].slice(0, 12);

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Experience</p>
        <h1 className="wb-title">经验</h1>
        <p className="wb-lede">
          申请、求职、课程、读论文的复盘。每届踩过的坑写下来，下一届就不用再踩一遍。
        </p>
        <p className="wb-quiet mt-2">{all.length} 篇</p>
      </header>

      <details className="wb-disclosure mt-4" open={Boolean(draftTitle || draftBody)}>
        <summary>{draftTitle ? "从这次问答起草" : "写一篇"}</summary>
        <div className="wb-disclosure-body">
          <ExperienceForm
            draftTitle={draftTitle}
            draftBody={draftBody}
          />
        </div>
      </details>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
        <Link
          href="/internal/experiences"
          className={`wb-tag${!kind ? " is-on" : ""}`}
        >
          全部
        </Link>
        {experienceKinds.map((item) => (
          <Link
            key={item}
            href={`/internal/experiences?kind=${encodeURIComponent(item)}`}
            className={`wb-tag${kind === item ? " is-on" : ""}`}
          >
            {item}
          </Link>
        ))}
      </div>

      {schools.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[9.5px] text-ink-3">学校</span>
          {schools.map((school) => (
            <Link
              key={school}
              href={`/internal/experiences?q=${encodeURIComponent(school)}`}
              className="text-[11px] text-ink-3 hover:text-red"
            >
              {school}
            </Link>
          ))}
        </div>
      ) : null}

      <form action="/internal/experiences" className="mt-3">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="搜标题、正文、学校、公司…"
          aria-label="搜索经验"
          className="wb-input"
        />
      </form>

      {rows.length === 0 ? (
        <p className="wb-empty">
          还没有匹配的经验帖。第一批总是最值钱的——你现在踩的坑，正好是明年别人要问的。
        </p>
      ) : (
        <ul className="mt-2">
          {rows.map((item) => {
            const age = ageInDays(item.verifiedAt);
            const stale = age > STALE_DAYS;
            return (
              <li key={item.id} className="border-b border-rule py-3.5">
                <Link href={`/internal/experiences/${item.id}`} className="group block">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="wb-tag wb-tag-quiet">{item.kind}</span>
                    <span className="font-mono text-[9.5px] text-ink-3">
                      {item.year}
                    </span>
                    {item.school ? (
                      <span className="font-mono text-[9.5px] text-ink-3">
                        {item.school}
                      </span>
                    ) : null}
                    {item.company ? (
                      <span className="font-mono text-[9.5px] text-ink-3">
                        {item.company}
                      </span>
                    ) : null}
                    {stale ? (
                      <span className="wb-tag" style={{ borderColor: "var(--rule-strong)" }}>
                        可能过期
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[14.5px] font-medium leading-snug text-ink group-hover:text-red">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-ink-3">
                    {item.result ? `${item.result} · ` : ""}
                    {stamp(item.createdAt)} · 最后确认 {stamp(item.verifiedAt)}
                  </p>
                </Link>
                <div className="mt-1.5 flex items-center gap-2">
                  <Avatar name={item.author.name} src={item.author.avatar} size={20} />
                  <Link
                    href={`/internal/members/${item.author.id}`}
                    className="text-[11.5px] text-ink-2 hover:text-red"
                  >
                    {item.author.name}
                  </Link>
                  {item.author.cohort ? (
                    <span className="font-mono text-[9px] text-ink-3">
                      {item.author.cohort} 届
                    </span>
                  ) : null}
                  <Link
                    href={`/internal/members/${item.author.id}`}
                    className="ml-auto wb-quiet hover:text-red"
                  >
                    向 TA 请教 →
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
