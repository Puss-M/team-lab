import type { Metadata } from "next";
import Avatar from "@/components/members/Avatar";
import { currentMember } from "@/lib/members/session";
import { listAudit, listMembers } from "@/lib/members/store";
import {
  removeMemberAction,
  promoteAction,
  resetPasswordAction,
} from "@/lib/members/actions";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "成员管理" };

type Props = { searchParams: Promise<{ temp?: string; for?: string }> };

/**
 * Admin roster: promote, reset a password, remove.
 *
 * There is no email service on this deployment, so a reset produces a temporary
 * password that the admin reads once and hands over in person. That is worse
 * than an email link and better than editing the JSON by hand.
 */
export default async function PeoplePage({ searchParams }: Props) {
  const admin = await currentMember();
  if (!admin) return null;

  const { temp, for: forId } = await searchParams;
  const [members, audit] = await Promise.all([listMembers(), listAudit(20)]);
  const target = forId ? members.find((member) => member.id === forId) : undefined;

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

  return (
    <div>
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · People</p>
        <h1 className="wb-title">成员管理</h1>
        <p className="wb-lede">
          {members.length} 个账号。重置密码会生成一个临时密码，只显示这一次。
        </p>
      </header>

      {temp ? (
        <div className="mt-4 border border-red bg-paper p-3">
          <p className="font-mono text-[9.5px] text-red">只显示这一次</p>
          <p className="mt-1 text-[13px] text-ink">
            {target ? `${target.profile.name} 的临时密码：` : "临时密码："}
            <code className="ml-1 border border-rule bg-paper-2 px-1.5 py-0.5 font-mono text-[13px] text-ink">
              {decodeURIComponent(temp)}
            </code>
          </p>
          <p className="wb-hint">
            当面交给对方，请他在「账号安全」里自己改掉。关掉页面就看不到了。
          </p>
        </div>
      ) : null}

      <ul className="mt-3">
        {members.map((member) => (
          <li key={member.id} className="border-b border-rule py-3">
            <div className="flex flex-wrap items-start gap-2.5">
              <Avatar
                name={member.profile.name || member.name}
                src={
                  member.profile.avatar ? `/internal/avatars/${member.id}` : undefined
                }
                size={30}
                className="mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[13.5px] font-medium text-ink">
                    {member.profile.name || member.name}
                  </span>
                  {member.role === "admin" ? (
                    <span className="wb-tag wb-tag-quiet">管理员</span>
                  ) : null}
                  {!member.profile.visible ? (
                    <span className="wb-tag wb-tag-quiet">未公开</span>
                  ) : null}
                </p>
                <p className="wb-row-meta">
                  {member.email} ·{" "}
                  {[member.profile.cohort && `${member.profile.cohort} 届`, member.profile.now, member.profile.city]
                    .filter(Boolean)
                    .join(" · ") || "资料为空"}{" "}
                  · 加入 {stamp(member.createdAt)}
                </p>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              <form action={resetPasswordAction}>
                <input type="hidden" name="id" value={member.id} />
                <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
                  重置密码
                </button>
              </form>

              {member.id !== admin.id ? (
                <form action={promoteAction}>
                  <input type="hidden" name="id" value={member.id} />
                  <input
                    type="hidden"
                    name="role"
                    value={member.role === "admin" ? "member" : "admin"}
                  />
                  <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
                    {member.role === "admin" ? "取消管理员" : "设为管理员"}
                  </button>
                </form>
              ) : null}

              {member.id !== admin.id ? (
                <form action={removeMemberAction}>
                  <input type="hidden" name="id" value={member.id} />
                  <button type="submit" className="wb-btn wb-btn-red wb-btn-sm">
                    删除账号
                  </button>
                </form>
              ) : null}
            </div>
          </li>
        ))}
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
              <span className="font-mono text-[10px] text-red">{entry.action}</span>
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
