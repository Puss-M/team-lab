import type { Metadata } from "next";
import Composer from "@/components/members/Composer";
import FeedList from "@/components/members/FeedList";
import { currentMember } from "@/lib/members/session";
import { feedStats, getFeed, listAnnouncements } from "@/lib/members/store";
import Link from "next/link";

export const metadata: Metadata = { title: "新鲜事" };

export default async function FeedPage() {
  const member = await currentMember();
  if (!member) return null;

  const [items, stats, announcements] = await Promise.all([
    getFeed(member.id),
    feedStats(),
    listAnnouncements(),
  ]);
  const pinned = announcements.slice(0, 2);

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Feed</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          新鲜事
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          读到的论文、正在搭的东西、找不到人问的问题，都可以放在这里。
        </p>
        <p className="label mt-3">
          {stats.posts} 条动态 · {stats.replies} 条回复
        </p>
      </header>

      {pinned.length > 0 ? (
        <ul className="mt-8 border-y border-rule">
          {pinned.map((item) => (
            <li key={item.id} className="border-b border-rule py-3 last:border-b-0">
              <Link href="/internal/announcements" className="group flex items-baseline gap-3">
                <span className="font-mono text-[9.5px] text-red">公告</span>
                <span className="min-w-0 flex-1 truncate text-[14px] text-ink transition-colors group-hover:text-red">
                  {item.title}
                </span>
                <span className="label shrink-0">{item.author}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-8">
        <Composer />
      </div>

      <div className="mt-8">
        <h2 className="border-b border-rule pb-2.5 font-mono text-[10.5px] tracking-[0.02em] text-red">
          动态
        </h2>
        <FeedList items={items} />
      </div>
    </div>
  );
}
