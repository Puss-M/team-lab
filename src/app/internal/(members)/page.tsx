import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/members/Avatar";
import { currentMember } from "@/lib/members/session";
import {
  activityByMonth,
  dashboard,
  feedStats,
  getFeed,
  listAnnouncements,
  listEvents,
  nextEvent,
  setupProgress,
} from "@/lib/members/store";
import { stamp } from "@/lib/format";
import { nowMs } from "@/lib/members/clock";

export const metadata: Metadata = { title: "实验室" };

/**
 * The workbench home. Shows what is happening now and what needs a person,
 * then points at the four things worth doing: read the feed, meet someone new,
 * answer an ask, look at the map. Nothing here repeats what the tabs already say.
 */
export default async function WorkbenchPage() {
  const member = await currentMember();
  if (!member) return null;

  const [dash, stats, feed, announcements, upcoming, upcomingEvent, months] =
    await Promise.all([
      dashboard(member.id),
      feedStats(),
      getFeed(member.id, 4),
      listAnnouncements(),
      listEvents(member.id),
      nextEvent(member.id),
      activityByMonth(6),
    ]);

  const progress = setupProgress(member.profile);
  const name = member.profile.name || member.name;
  const pinned = announcements.slice(0, 1);
  const thisWeek = upcoming.filter((event) => {
    if (event.past) return false;
    const days = (new Date(event.startsAt).getTime() - nowMs()) / 86_400_000;
    return days <= 7;
  });
  const peak = Math.max(1, ...months.map((month) => month.posts + month.experiences));

  return (
    <div>
      <header className="wb-hero">
        <div className="min-w-0">
          <h1 className="wb-hero-title">
            {greeting()}，{name}
          </h1>
          <p className="wb-hero-sub">
            {dash.members} 位成员 · 近 30 天 {stats.authorsThisMonth} 人发过言 ·{" "}
            {stamp(new Date().toISOString())}
          </p>
        </div>
        <Link href="/internal/feed" className="wb-btn wb-btn-solid wb-btn-sm">
          写一条
        </Link>
      </header>

      {pinned.length > 0 ? (
        <ul className="mt-3">
          {pinned.map((item) => (
            <li key={item.id} className="wb-row">
              <span className="wb-tag wb-tag-quiet shrink-0">公告</span>
              <div className="wb-row-main">
                <Link
                  href={`/internal/announcements#${item.id}`}
                  className="wb-row-name hover:text-red"
                >
                  {item.title}
                </Link>
                <p className="wb-row-meta">
                  {item.author} · {stamp(item.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4 flex flex-col gap-2">
        {upcomingEvent ? (
          <Link href={`/internal/events#${upcomingEvent.id}`} className="wb-next">
            <span className="wb-next-when">{when(upcomingEvent.startsAt)}</span>
            <span className="wb-next-title min-w-0">{upcomingEvent.title}</span>
            <span className="wb-next-meta">
              {upcomingEvent.place ? `${upcomingEvent.place} · ` : ""}
              {upcomingEvent.attendees.length} 人报名
              {upcomingEvent.capacity ? ` / ${upcomingEvent.capacity}` : ""}
              {upcomingEvent.attending ? " · 你已报名" : ""}
            </span>
          </Link>
        ) : (
          <Link href="/internal/events" className="wb-next">
            <span className="wb-next-when">暂无安排</span>
            <span className="wb-next-title">还没有接下来的活动</span>
            <span className="wb-next-meta">发起一次组会或分享 →</span>
          </Link>
        )}

        {dash.pendingAsks > 0 ? (
          <Link href="/internal/asks" className="wb-next">
            <span className="wb-next-when">待处理</span>
            <span className="wb-next-title">
              {dash.pendingAsks} 条求助在等你
            </span>
            <span className="wb-next-meta">学弟学妹想知道你走过的路 →</span>
          </Link>
        ) : null}
      </div>

      <div className="wb-stats">
        <div className="wb-stat">
          <p className="wb-stat-value">{dash.members}</p>
          <p className="wb-stat-label">成员</p>
        </div>
        <div className="wb-stat">
          <p className="wb-stat-value">{stats.posts}</p>
          <p className="wb-stat-label">动态</p>
        </div>
        <div className="wb-stat">
          <p className="wb-stat-value">{dash.experiences}</p>
          <p className="wb-stat-label">经验帖</p>
        </div>
        <div className="wb-stat">
          <p className="wb-stat-value">{thisWeek.length}</p>
          <p className="wb-stat-label">本周活动</p>
        </div>
      </div>

      {progress.done < progress.total ? (
        <div className="wb-section">
          <div className="wb-section-head">
            <h2 className="wb-section-title">把档案补完</h2>
            <span className="wb-section-title" style={{ color: "var(--ink-3)" }}>
              {progress.done}/{progress.total}
            </span>
          </div>
          <p className="wb-empty" style={{ paddingBottom: 8 }}>
            还差{progress.nextLabel}。填完之后你会出现在「找人」和地球上，学弟学妹才找得到你。
          </p>
          <Link href="/internal/setup" className="wb-btn wb-btn-red wb-btn-sm">
            继续填写 →
          </Link>
        </div>
      ) : null}

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">新动态</h2>
          <Link href="/internal/feed" className="wb-more">
            {stats.posts} 条 →
          </Link>
        </div>
        {feed.length === 0 ? (
          <p className="wb-empty">
            还没有人发言。写下第一条——读过的一篇论文、正在调的一个 bug。
          </p>
        ) : (
          <ul>
            {feed.map((item) => (
              <li key={item.id} className="wb-row">
                <Avatar
                  name={item.author.name}
                  src={item.author.avatar}
                  size={26}
                  className="mt-0.5"
                />
                <div className="wb-row-main">
                  <p className="wb-row-meta">
                    <span className="text-ink">{item.author.name}</span>
                    {item.author.city ? ` · ${item.author.city}` : ""} ·{" "}
                    {stamp(item.createdAt)}
                  </p>
                  <p className="wb-row-body mt-0.5 line-clamp-3">{item.body}</p>
                  {item.replies.length > 0 ? (
                    <p className="wb-row-meta mt-1">
                      {item.replies.length} 条回复
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">可以请教的人</h2>
          <Link href="/internal/members" className="wb-more">
            全部成员 →
          </Link>
        </div>
        {dash.suggestions.length === 0 ? (
          <p className="wb-empty">
            在档案里写下研究方向，这里会推荐能帮上忙的人。
          </p>
        ) : (
          <ul>
            {dash.suggestions.map((person) => (
              <li key={person.id}>
                <Link href={`/internal/members/${person.id}`} className="wb-row group">
                  <Avatar
                    name={person.name}
                    src={person.avatar}
                    size={30}
                    className="mt-0.5"
                  />
                  <div className="wb-row-main">
                    <p className="wb-row-name group-hover:text-red">
                      {person.name}
                      {person.cohort ? (
                        <span className="wb-row-meta ml-2">{person.cohort} 届</span>
                      ) : null}
                    </p>
                    <p className="wb-row-meta">
                      {[person.now, person.city].filter(Boolean).join(" · ") ||
                        "资料待完善"}
                    </p>
                    {person.helpWith.length > 0 ? (
                      <p className="wb-row-meta mt-0.5 text-red">
                        能帮：{person.helpWith.slice(0, 2).join(" / ")}
                      </p>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">新加入</h2>
          <Link href="/internal/members" className="wb-more">
            找人 →
          </Link>
        </div>
        <ul>
          {dash.recentMembers.map((person) => (
            <li key={person.id}>
              <Link href={`/internal/members/${person.id}`} className="wb-row group">
                <Avatar name={person.name} src={person.avatar} size={26} className="mt-0.5" />
                <div className="wb-row-main">
                  <p className="wb-row-name group-hover:text-red">{person.name}</p>
                  <p className="wb-row-meta">
                    {[person.cohort && `${person.cohort} 届`, person.program, person.city]
                      .filter(Boolean)
                      .join(" · ") || "刚加入"}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">近半年</h2>
          <Link href="/internal/yearbook" className="wb-more">
            年鉴 →
          </Link>
        </div>
        {/* Two tones: ink for conversation, red for written-down knowledge. A
            single black bar said "something happened" without saying what. */}
        <div className="mt-3 flex items-end gap-2">
          {months.map((month) => {
            const total = month.posts + month.experiences;
            const askHeight = Math.max(0, (month.posts / peak) * 56);
            const learntHeight = Math.max(0, (month.experiences / peak) * 56);
            return (
              <div key={month.key} className="flex-1">
                <div
                  className="flex w-full flex-col justify-end"
                  style={{ height: 56 }}
                  title={`${month.key}：${month.posts} 条动态 · ${month.experiences} 篇经验 · ${month.events} 场活动`}
                >
                  {learntHeight > 0 ? (
                    <div
                      style={{ height: learntHeight, background: "var(--red)" }}
                    />
                  ) : null}
                  {askHeight > 0 ? (
                    <div
                      style={{ height: askHeight, background: "var(--ink)" }}
                    />
                  ) : null}
                  {total === 0 ? (
                    <div style={{ height: 2, background: "var(--rule)" }} />
                  ) : null}
                </div>
                <p className="mt-1.5 text-center font-mono text-[10px] text-ink-3">
                  {month.key.slice(5)}
                </p>
                {total > 0 ? (
                  <p className="text-center font-mono text-[10px] text-ink-2">
                    {total}
                  </p>
                ) : (
                  <p className="text-center font-mono text-[10px] text-ink-3">—</p>
                )}
              </div>
            );
          })}
        </div>
        <p className="wb-hint mt-2 flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              style={{ width: 8, height: 8, background: "var(--ink)", display: "inline-block" }}
            />
            动态
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              style={{ width: 8, height: 8, background: "var(--red)", display: "inline-block" }}
            />
            经验帖
          </span>
        </p>
      </section>
    </div>
  );
}

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      hour12: false,
    }).format(new Date())
  );
  if (hour < 6) return "这么晚还在";
  if (hour < 11) return "早上好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

function when(iso: string): string {
  const date = new Date(iso);
  const days = Math.round((date.getTime() - nowMs()) / 86_400_000);
  const time = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  if (days === 0) return `今天 ${time}`;
  if (days === 1) return `明天 ${time}`;
  return time;
}
