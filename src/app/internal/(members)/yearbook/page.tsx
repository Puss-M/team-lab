import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/members/Avatar";
import { currentMember } from "@/lib/members/session";
import {
  activityByMonth,
  exportDatabase,
  listMembers,
  publicProfile,
} from "@/lib/members/store";
import { groupByCountry } from "@/lib/members/setup";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "年鉴" };

type Props = { searchParams: Promise<{ year?: string }> };

/**
 * The yearbook.
 *
 * Everything is derived: joins, posts, experiences, events, where people are.
 * That is deliberate — an annual artefact that requires someone to assemble it
 * every June is the first thing to be skipped when the club gets busy.
 */
export default async function YearbookPage({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) return null;

  const { year } = await searchParams;
  const db = await exportDatabase();
  const members = await listMembers();
  const thisYear = year ?? String(new Date().getFullYear());

  const inYear = (iso?: string) => Boolean(iso && iso.slice(0, 4) === thisYear);

  const joined = members.filter((row) => inYear(row.createdAt));
  const posts = db.posts.filter((post) => !post.deletedAt && inYear(post.createdAt));
  const rootPosts = posts.filter((post) => !post.parentId);
  const experiences = db.experiences.filter(
    (item) => !item.archivedAt && inYear(item.createdAt)
  );
  const events = db.events.filter((item) => !item.cancelledAt && inYear(item.startsAt));
  const visible = members.filter((row) => row.profile.visible);

  const authors = new Set(posts.map((post) => post.authorId));
  const writers = new Set(experiences.map((item) => item.authorId));
  const countries = groupByCountry(
    visible.map((row) => ({
      country: row.profile.country,
      city: row.profile.city,
    }))
  );

  const months = await activityByMonth(12);
  const peak = Math.max(
    1,
    ...months.map((month) => month.posts + month.experiences + month.events)
  );

  const now = visible
    .filter((row) => row.profile.city)
    .map((row) => publicProfile(row));
  const byCity = [...new Set(now.map((row) => row.city))];

  return (
    <div className="max-w-[760px]">
      <header className="border-b border-ink pb-5 text-center">
        <p className="wb-eyebrow">Swift Coding Club</p>
        <h1 className="mt-2 font-display text-[clamp(30px,6vw,46px)] font-semibold leading-none text-ink">
          {thisYear}
        </h1>
        <p className="mt-2 font-display text-[17px] italic text-ink-3">年鉴</p>
      </header>

      <section className="mt-6 text-center">
        <p className="font-display text-[clamp(17px,3vw,21px)] leading-[1.7] text-ink-2">
          这一年，{joined.length > 0 ? `${joined.length} 人加入，` : ""}
          {authors.size} 人在动态里说了话，
          {writers.size > 0 ? `${writers.size} 人写下了 ${experiences.length} 篇复盘，` : ""}
          实验室的人分布在 {countries.length} 个国家与地区的 {byCity.length} 个城市。
        </p>
      </section>

      <div className="wb-stats mt-6">
        <div className="wb-stat">
          <p className="wb-stat-value">{visible.length}</p>
          <p className="wb-stat-label">成员</p>
        </div>
        <div className="wb-stat">
          <p className="wb-stat-value">{rootPosts.length}</p>
          <p className="wb-stat-label">动态</p>
        </div>
        <div className="wb-stat">
          <p className="wb-stat-value">{experiences.length}</p>
          <p className="wb-stat-label">经验帖</p>
        </div>
        <div className="wb-stat">
          <p className="wb-stat-value">{events.length}</p>
          <p className="wb-stat-label">活动</p>
        </div>
      </div>

      <section className="wb-section">
        <h2 className="wb-section-title">全年的动静</h2>
        <div className="mt-3 flex items-end gap-1.5">
          {months.map((month) => {
            const total = month.posts + month.experiences + month.events;
            const posts = (month.posts / peak) * 68;
            const learned = (month.experiences / peak) * 68;
            const events = (month.events / peak) * 68;
            return (
              <div key={month.key} className="flex-1">
                <div
                  className="flex w-full flex-col justify-end"
                  style={{ height: 68 }}
                  title={`${month.key}：${month.posts} 条动态 · ${month.experiences} 篇经验 · ${month.events} 场活动`}
                >
                  {events > 0 ? (
                    <div style={{ height: events, background: "var(--rule-strong)" }} />
                  ) : null}
                  {learned > 0 ? (
                    <div style={{ height: learned, background: "var(--red)" }} />
                  ) : null}
                  {posts > 0 ? (
                    <div style={{ height: posts, background: "var(--ink)" }} />
                  ) : null}
                  {total === 0 ? (
                    <div style={{ height: 2, background: "var(--rule)" }} />
                  ) : null}
                </div>
                <p className="mt-1 text-center font-mono text-[10px] text-ink-3">
                  {month.key.slice(5)}
                </p>
                <p className="text-center font-mono text-[10px] text-ink-2">
                  {total > 0 ? total : "—"}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {countries.length > 0 ? (
        <section className="wb-section">
          <h2 className="wb-section-title">人在哪里</h2>
          <ul className="mt-2">
            {countries.map((row) => (
              <li
                key={row.country}
                className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-rule py-1.5"
              >
                <span className="text-[13px] text-ink">{row.country}</span>
                <span className="font-mono text-[10px] text-ink-3">
                  {row.cities.join(" · ")}
                </span>
                <span className="font-mono text-[10px] text-ink-2">{row.count}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {joined.length > 0 ? (
        <section className="wb-section">
          <h2 className="wb-section-title">今年加入</h2>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
            {joined.map((row) => (
              <li key={row.id} className="flex items-center gap-1.5">
                <Avatar
                  name={row.profile.name || row.name}
                  src={
                    row.profile.avatar
                      ? `/internal/avatars/${row.id}?v=${encodeURIComponent(row.profile.avatar)}`
                      : undefined
                  }
                  size={20}
                />
                <span className="text-[12px] text-ink">
                  {row.profile.name || row.name}
                </span>
                {row.profile.cohort ? (
                  <span className="font-mono text-[9px] text-ink-3">
                    {row.profile.cohort}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {experiences.length > 0 ? (
        <section className="wb-section">
          <h2 className="wb-section-title">今年写下的</h2>
          <ul className="mt-2">
            {experiences.map((item) => (
              <li key={item.id} className="border-b border-rule">
                <Link
                  href={`/internal/experiences/${item.id}`}
                  className="flex items-baseline justify-between gap-3 py-2 hover:text-red"
                >
                  <span className="min-w-0 truncate text-[12.5px] text-ink">
                    {item.title}
                  </span>
                  <span className="shrink-0 font-mono text-[9px] text-ink-3">
                    {item.kind} · {stamp(item.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {events.length > 0 ? (
        <section className="wb-section">
          <h2 className="wb-section-title">今年办过的活动</h2>
          <ul className="mt-2">
            {events.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-rule py-1.5"
              >
                <span className="min-w-0 truncate text-[12.5px] text-ink">
                  {item.title}
                </span>
                <span className="font-mono text-[9px] text-ink-3">
                  {stamp(item.startsAt)} · {item.attendees.length} 人
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="mt-10 border-t border-rule pt-4 text-center">
        <p className="wb-quiet">
          起点 · 成都 中国 · 成立于 2023
        </p>
        <p className="mb-0 mt-2 text-[11px] leading-relaxed text-ink-3">
          这份年鉴由站内数据自动生成，没有一份是手写的。
          用浏览器「打印」就能存成 PDF，发给每一位成员。
        </p>
        <div className="mt-3 flex justify-center gap-2">
          <Link
            href="/internal/handover"
            className="wb-btn wb-btn-quiet wb-btn-sm"
          >
            导出数据
          </Link>
          <Link href="/internal" className="wb-btn wb-btn-quiet wb-btn-sm">
            回到首页
          </Link>
        </div>
      </footer>
    </div>
  );
}
