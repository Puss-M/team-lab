import type { Metadata } from "next";
import Link from "next/link";
import Composer from "@/components/members/Composer";
import FeedList from "@/components/members/FeedList";
import { currentMember } from "@/lib/members/session";
import { feedStats, getFeed, listAnnouncements } from "@/lib/members/store";
import { topics } from "@/lib/members/topics";

export const metadata: Metadata = { title: "新鲜事" };

type Props = { searchParams: Promise<{ topic?: string }> };

export default async function FeedPage({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) return null;

  const { topic } = await searchParams;
  const [items, stats, announcements] = await Promise.all([
    getFeed(member.id, 40, topic),
    feedStats(),
    listAnnouncements(),
  ]);
  const pinned = announcements.slice(0, 2);

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Feed</p>
        <h1 className="wb-title">新鲜事</h1>
        <p className="wb-lede">
          读到的论文、正在搭的东西、找不到人问的问题，都可以放在这里。
        </p>
        <p className="wb-quiet mt-2">
          {stats.posts} 条动态 · {stats.replies} 条回复 · 近 30 天 {stats.authorsThisMonth} 人发过言
        </p>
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
                <p className="wb-row-meta">{item.author}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <details className="wb-disclosure mt-4">
        <summary>发一条新鲜事</summary>
        <div className="wb-disclosure-body">
          <Composer compact />
        </div>
      </details>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <Link href="/internal/feed" className={`wb-tag${!topic ? " is-on" : ""}`}>
          全部
        </Link>
        {topics.map((item) => (
          <Link
            key={item.slug}
            href={`/internal/feed?topic=${item.slug}`}
            className={`wb-tag${topic === item.slug ? " is-on" : ""}`}
          >
            {item.cn}
          </Link>
        ))}
      </div>

      <div className="mt-2">
        <FeedList items={items} />
      </div>
    </div>
  );
}
