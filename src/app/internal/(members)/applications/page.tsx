import type { Metadata } from "next";
import Link from "next/link";
import ApplicationActions from "@/components/members/ApplicationActions";
import { currentMember } from "@/lib/members/session";
import {
  listApplications,
  listInvites,
  inviteStatus,
} from "@/lib/members/store";
import {
  createInviteForApplicationAction,
  dismissApplicationAction,
} from "@/lib/members/actions";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "加入申请" };

/**
 * Inbound applications from the public /join form.
 *
 * The whole point of storing them instead of sending mail is that answering is
 * one click: the invite is generated from the application, and the application
 * remembers which code it got so a second admin does not issue another.
 */
export default async function ApplicationsPage() {
  const admin = await currentMember();
  if (!admin) return null;
  if (admin.role !== "admin") {
    return (
      <div>
        <header className="wb-head">
          <p className="wb-eyebrow">实验室 · Admin</p>
          <h1 className="wb-title">加入申请</h1>
        </header>
        <p className="wb-empty">只有管理员可以查看。</p>
      </div>
    );
  }

  const [applications, invites] = await Promise.all([
    listApplications(),
    listInvites(),
  ]);
  const openInvites = invites.filter((invite) => inviteStatus(invite) === "open");

  return (
    <div className="max-w-[760px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Applications</p>
        <h1 className="wb-title">加入申请</h1>
        <p className="wb-lede">
          来自公开站「加入」页的申请。看中了就直接发一个邀请码，对方用它注册。
        </p>
        <p className="wb-quiet mt-2">
          {applications.length} 条待处理 · {openInvites.length} 个可用邀请码
        </p>
      </header>

      {applications.length === 0 ? (
        <p className="wb-empty">
          还没有新的申请。公开站的「加入」页收到的留言会出现在这里。
        </p>
      ) : (
        <ul className="mt-2">
          {applications.map((application) => (
            <li key={application.id} className="border-b border-rule py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-[14px] font-medium text-ink">
                  {application.name}
                  <span className="ml-2 wb-tag wb-tag-quiet">{application.direction}</span>
                </p>
                <span className="wb-quiet">{stamp(application.createdAt)}</span>
              </div>

              <p className="wb-row-meta mt-0.5">
                {application.contact}
                {application.github ? ` · ${application.github}` : ""}
              </p>

              <p className="mt-2 whitespace-pre-line border-l border-rule pl-3 text-[13px] leading-[1.8] text-ink-2">
                {application.message}
              </p>

              <ApplicationActions
                id={application.id}
                name={application.name}
                issueAction={createInviteForApplicationAction}
                dismissAction={dismissApplicationAction}
              />

              <Link
                href="/internal/invites"
                className="wb-quiet mt-1 inline-block hover:text-red"
              >
                手动生成邀请码 →
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="wb-hint mt-6">
        发出邀请码之后，记得把码发给对方（页面上的「邀请码」页可以出二维码）。
        这里不会自动发邮件——系统没有接邮件服务。
      </p>
    </div>
  );
}
