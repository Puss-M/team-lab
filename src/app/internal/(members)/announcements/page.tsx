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
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Announcements</p>
        <h1 className="wb-title">公告</h1>
        <p className="wb-lede">
          实验室的通知、约定与固定安排。发布时会推送给所有人。
        </p>
      </header>

      {isAdmin ? (
        <details className="wb-disclosure mt-4">
          <summary>发布公告</summary>
          <div className="wb-disclosure-body">
            <AnnouncementForm />
          </div>
        </details>
      ) : null}

      <div className="mt-4">
        {items.length === 0 ? (
          <p className="wb-empty">
            还没有公告。
            {isAdmin ? "在上面发布第一条。" : "管理员发布后会出现在这里。"}
          </p>
        ) : (
          <ul className="border-t border-ink">
            {items.map((item) => (
              <li key={item.id} id={item.id} className="border-b border-rule py-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="font-display text-[17px] leading-snug text-ink">
                    {item.title}
                  </h2>
                  <span className="wb-quiet">{stamp(item.createdAt)}</span>
                  <span className="wb-quiet">{item.author}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-[13.5px] leading-[1.85] text-ink-2">
                  {item.body}
                </p>
                {isAdmin ? (
                  <form action={archiveAnnouncementAction} className="mt-2">
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      className="font-mono text-[10px] text-ink-3 transition-colors hover:text-red"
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
