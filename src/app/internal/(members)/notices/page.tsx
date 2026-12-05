import type { Metadata } from "next";
import Link from "next/link";
import { currentMember } from "@/lib/members/session";
import { listNotices } from "@/lib/members/store";
import { markNoticesReadAction } from "@/lib/members/actions";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "收件箱" };

const kindLabel: Record<string, string> = {
  reply: "回复",
  mention: "提到你",
  event: "活动",
  announcement: "公告",
  invite: "邀请",
  ask: "求助",
};

export default async function NoticesPage() {
  const member = await currentMember();
  if (!member) return null;

  const notices = await listNotices(member.id);
  const unread = notices.filter((notice) => !notice.readAt).length;

  return (
    <div className="max-w-[720px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Inbox</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="wb-title">收件箱</h1>
          {unread > 0 ? (
            <form action={markNoticesReadAction}>
              <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
                全部标为已读
              </button>
            </form>
          ) : null}
        </div>
        <p className="wb-lede">
          {unread > 0 ? `${unread} 条未读。` : "都读完了。"}
          有人回复你、发公告、发起活动，或者向你求助时，会出现在这里。
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link href="/internal/asks" className="link-red text-[12px]">
            我的求助 →
          </Link>
          <Link href="/internal/feed" className="wb-quiet hover:text-red">
            回到新鲜事
          </Link>
        </div>
      </header>

      {notices.length === 0 ? (
        <p className="wb-empty">
          还没有通知。别人回复你、或者有人向你求助时，会出现在这里。
        </p>
      ) : (
        <ul className="mt-1">
          {notices.map((notice) => (
            <li
              key={notice.id}
              className={`border-b border-rule ${notice.readAt ? "opacity-55" : ""}`}
            >
              <Link href={notice.href} className="group flex items-start gap-2.5 py-3">
                <span
                  aria-hidden="true"
                  className={`mt-[0.6em] h-[5px] w-[5px] shrink-0 ${
                    notice.readAt ? "bg-transparent" : "bg-red"
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] leading-relaxed text-ink group-hover:text-red">
                    {notice.text}
                  </span>
                  <span className="mt-0.5 flex items-baseline gap-2">
                    <span
                      className={`font-mono text-[9.5px] ${
                        notice.kind === "ask" ? "text-red" : "text-ink-3"
                      }`}
                    >
                      {kindLabel[notice.kind] ?? notice.kind}
                    </span>
                    <span className="wb-quiet">{stamp(notice.createdAt)}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
