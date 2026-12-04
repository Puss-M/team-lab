import type { Metadata } from "next";
import { currentMember } from "@/lib/members/session";
import { listAnnouncements } from "@/lib/members/store";
import AnnouncementForm from "@/components/members/AnnouncementForm";
import { archiveAnnouncementAction } from "@/lib/members/actions";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "公告" };

export default async function AnnouncementsPage() {
  const member = await currentMember();
  if (!member) return null;

  const items = await listAnnouncements();
  const isAdmin = member.role === "admin";

  return (
    <div className="max-w-[760px]">
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Announcements</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          公告
        </h1>
        <p className="mt-4 text-[14.5px] leading-[1.9] text-ink-2">
          实验室的通知、约定与固定安排。发布时会推送给所有人。
        </p>
      </header>

      {isAdmin ? (
        <div className="mt-8">
          <AnnouncementForm />
        </div>
      ) : null}

      <div className="mt-10">
        {items.length === 0 ? (
          <p className="border-t border-rule py-8 text-[14px] leading-[1.9] text-ink-2">
            还没有公告。
            {isAdmin ? "在上面发布第一条。" : "管理员发布后会出现在这里。"}
          </p>
        ) : (
          <ul className="border-t border-ink">
            {items.map((item) => (
              <li key={item.id} className="border-b border-rule py-6">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h2 className="font-display text-[21px] leading-snug text-ink">
                    {item.title}
                  </h2>
                  <time className="label" dateTime={item.createdAt}>
                    {stamp(item.createdAt)}
                  </time>
                  <span className="label">{item.author}</span>
                </div>
                <p className="mt-2.5 whitespace-pre-line text-[14.5px] leading-[1.95] text-ink-2">
                  {item.body}
                </p>
                {isAdmin ? (
                  <form action={archiveAnnouncementAction} className="mt-3">
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      className="font-mono text-[10.5px] text-ink-3 transition-colors hover:text-red"
                    >
                      归档
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
