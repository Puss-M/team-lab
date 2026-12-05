import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/members/Avatar";
import { destinationGroups } from "@/lib/members/store";
import { publicProfile, listMembers } from "@/lib/members/store";

export const metadata: Metadata = { title: "去向" };

/**
 * Every school and company someone has gone to, with the people attached.
 * This is the page a junior actually needs: "who went to Maryland" answered in
 * one screen, instead of scanning 40 profiles.
 */
export default async function DestinationsPage() {
  const groups = await destinationGroups();
  const members = await listMembers();
  const schools = groups.filter((group) => group.kind === "school");
  const companies = groups.filter((group) => group.kind === "company");
  const placed = members.filter(
    (member) => member.profile.visible && member.profile.city
  ).length;

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Destinations</p>
        <h1 className="wb-title">去向</h1>
        <p className="wb-lede">
          按学校和公司整理。点一个人看他的档案，写过经验帖的会一起列出来。
        </p>
        <p className="wb-quiet mt-2">
          {schools.length} 所学校 · {companies.length} 家公司 · {placed} 位成员标注了所在地
        </p>
      </header>

      {groups.length === 0 ? (
        <p className="wb-empty">
          还没有学校或公司信息。在档案里填上「现在在做什么」和「教育经历」，
          这里就会自动出现。
          <Link href="/internal/me" className="link-red mx-1">
            去填档案
          </Link>
        </p>
      ) : null}

      {schools.length > 0 ? (
        <section className="wb-section">
          <div className="wb-section-head">
            <h2 className="wb-section-title">学校</h2>
            <span className="wb-quiet">{schools.length}</span>
          </div>
          <ul>
            {schools.map((group) => (
              <li key={`school-${group.name}`} className="border-b border-rule py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-[14px] font-medium text-ink">{group.name}</p>
                  <span className="wb-quiet">
                    {group.members.length} 人
                    {group.experiences.length > 0
                      ? ` · ${group.experiences.length} 篇经验`
                      : ""}
                  </span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
                  {group.members.map((person) => (
                    <li key={person.id}>
                      <Link
                        href={`/internal/members/${person.id}`}
                        className="inline-flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-red"
                      >
                        <Avatar name={person.name} src={person.avatar} size={18} />
                        {person.name}
                        {person.cohort ? (
                          <span className="font-mono text-[9px] text-ink-3">
                            {person.cohort}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
                {group.experiences.length > 0 ? (
                  <ul className="mt-2 border-t border-rule pt-1.5">
                    {group.experiences.slice(0, 4).map((item) => (
                      <li key={item.id}>
                        <Link
                          href={`/internal/experiences/${item.id}`}
                          className="flex items-baseline justify-between gap-2 py-1 text-[11.5px] text-ink-2 hover:text-red"
                        >
                          <span className="min-w-0 truncate">{item.title}</span>
                          <span className="shrink-0 font-mono text-[9px] text-ink-3">
                            {item.kind} · {item.year}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {companies.length > 0 ? (
        <section className="wb-section">
          <div className="wb-section-head">
            <h2 className="wb-section-title">公司</h2>
            <span className="wb-quiet">{companies.length}</span>
          </div>
          <ul>
            {companies.map((group) => (
              <li key={`company-${group.name}`} className="border-b border-rule py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="text-[14px] font-medium text-ink">{group.name}</p>
                  <span className="wb-quiet">{group.members.length} 人</span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
                  {group.members.map((person) => (
                    <li key={person.id}>
                      <Link
                        href={`/internal/members/${person.id}`}
                        className="inline-flex items-center gap-1.5 text-[12px] text-ink-2 hover:text-red"
                      >
                        <Avatar name={person.name} src={person.avatar} size={18} />
                        {person.name}
                        {person.cohort ? (
                          <span className="font-mono text-[9px] text-ink-3">
                            {person.cohort}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="wb-hint mt-6">
        学校和公司是从每个人的「教育经历」和「现在在做什么」里自动提取的。填得越规范，这里越准。
      </p>
    </div>
  );
}
