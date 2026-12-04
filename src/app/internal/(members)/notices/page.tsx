import type { Metadata } from "next";
import Link from "next/link";
import { currentMember } from "@/lib/members/session";
import { listNotices } from "@/lib/members/store";
import { markNoticesReadAction } from "@/lib/members/actions";

export const metadata: Metadata = { title: "通知" };

const kindLabel: Record<string, string> = {
  reply: "回复",
  mention: "提到你",
  event: "活动",
  announcement: "公告",
  invite: "邀请",
};

export default async function NoticesPage() {
  const member = await currentMember();
  if (!member) return null;

  const notices = await listNotices(member.id);
  const unread = notices.filter((n) => !n.readAt).length;

  return (
    <div className="max-w-[720px]">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink pb-6">
        <div>
          <p className="label">实验室 · Notices</p>
          <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
            通知
          </h1>
          <p className="mt-3 text-[14.5px] leading-[1.9] text-ink-2">
            {unread > 0 ? `${unread} 条未读。` : "都读完了。"}
          </p>
        </div>
        {unread > 0 ? (
          <form action={markNoticesReadAction}>
            <button type="submit" className="btn btn-line btn-sm">
              全部标为已读
            </button>
          </form>
        ) : null}
      </header>

      {notices.length === 0 ? (
        <p className="py-8 text-[14px] leading-[1.9] text-ink-2">
          还没有通知。有人发公告、活动，或者加入你的项目时，会出现在这里。
        </p>
      ) : (
        <ul>
          {notices.map((notice) => (
            <li
              key={notice.id}
              className={`border-b border-rule py-4 ${
                notice.readAt ? "opacity-60" : ""
              }`}
            >
              <Link href={notice.href} className="group flex items-baseline gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-[0.55em] h-[5px] w-[5px] shrink-0 ${
                    notice.readAt ? "bg-transparent" : "bg-red"
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span className="text-[14.5px] leading-relaxed text-ink transition-colors group-hover:text-red">
                    {notice.text}
                  </span>
                  <span className="mt-0.5 flex items-baseline gap-3">
                    <span className="font-mono text-[10px] text-ink-3">
                      {kindLabel[notice.kind] ?? notice.kind}
                    </span>
                    <time
                      className="label"
                      dateTime={notice.createdAt}
                    >
                      {new Date(notice.createdAt).toLocaleString("zh-CN", {
                        month: "numeric",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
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
