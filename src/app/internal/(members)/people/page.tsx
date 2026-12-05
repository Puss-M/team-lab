import type { Metadata } from "next";
import Avatar from "@/components/members/Avatar";
import PersonActions from "@/components/members/PersonActions";
import { currentMember } from "@/lib/members/session";
import { listAudit, listMembers } from "@/lib/members/store";
import { removeMemberAction, promoteAction } from "@/lib/members/actions";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "成员管理" };

/**
 * Admin roster: promote, reset a password, remove.
 *
 * There is no email service on this deployment, so a reset produces a temporary
 * password shown once, in place, in the action result — never in a URL.
 */
export default async function PeoplePage() {
  const admin = await currentMember();
  if (!admin) return null;

  if (admin.role !== "admin") {
    return (
      <div>
        <header className="wb-head">
          <p className="wb-eyebrow">实验室 · Admin</p>
          <h1 className="wb-title">成员管理</h1>
        </header>
        <p className="wb-empty">只有管理员可以进入这一页。</p>
      </div>
    );
  }

  const [members, audit] = await Promise.all([listMembers(), listAudit(20)]);

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · People</p>
        <h1 className="wb-title">成员管理</h1>
        <p className="wb-lede">
          {members.length} 个账号。重置密码会生成一个临时密码，只在页面上显示一次。
        </p>
      </header>

      <ul className="mt-3">
        {members.map((member) => {
          const name = member.profile.name || member.name;
          const isSelf = member.id === admin.id;
          return (
            <li key={member.id} className="border-b border-rule py-3">
              <div className="flex flex-wrap items-start gap-2.5">
                <Avatar
                  name={name}
                  src={member.profile.avatar ? `/internal/avatars/${member.id}?v=${encodeURIComponent(member.profile.avatar)}` : undefined}
                  size={30}
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-2">
                    <span className="text-[13.5px] font-medium text-ink">{name}</span>
                    {member.role === "admin" ? (
                      <span className="wb-tag wb-tag-quiet">管理员</span>
                    ) : null}
                    {!member.profile.visible ? (
                      <span className="wb-tag wb-tag-quiet">未公开</span>
                    ) : null}
                    {isSelf ? <span className="wb-tag wb-tag-quiet">你</span> : null}
                  </p>
                  <p className="wb-row-meta">
                    {member.email} ·{" "}
                    {[
                      member.profile.cohort && `${member.profile.cohort} 届`,
                      member.profile.now,
                      member.profile.city,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "资料为空"}{" "}
                    · 加入 {stamp(member.createdAt)}
                  </p>
                </div>
              </div>

              <PersonActions
                id={member.id}
                name={name}
                role={member.role}
                isSelf={isSelf}
                promoteAction={promoteAction}
                removeAction={removeMemberAction}
              />
            </li>
          );
        })}
      </ul>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">最近的改动</h2>
        </div>
        <ul className="mt-1">
          {audit.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-baseline gap-x-2.5 border-b border-rule py-1.5"
            >
              <span className="w-[86px] shrink-0 font-mono text-[9px] text-ink-3">
                {stamp(entry.at)}
              </span>
              <span className="font-mono text-[10.5px] text-ink">{entry.action}</span>
              {entry.detail ? (
                <span className="min-w-0 truncate text-[11px] text-ink-3">
                  {entry.detail}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
