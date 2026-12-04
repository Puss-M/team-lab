import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import InviteManager from "@/components/members/InviteManager";
import { currentMember } from "@/lib/members/session";
import { inviteStatus, listInvites } from "@/lib/members/store";

export const metadata: Metadata = { title: "邀请管理" };

export default async function InvitesPage() {
  const member = await currentMember();
  if (!member) redirect("/internal/signin");
  if (member.role !== "admin") redirect("/internal");

  const invites = (await listInvites()).map((invite) => ({
    ...invite,
    status: inviteStatus(invite),
  }));

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Invites</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          邀请
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          生成一次性邀请码或二维码发给同学。每个人用它注册一次，名额用完即失效。
        </p>
      </header>

      <InviteManager invites={invites} />

      <footer className="mt-10 border-t border-rule pt-5">
        <p className="text-[12.5px] leading-relaxed text-ink-3">
          二维码指向 <span className="font-mono">/internal/signup?code=…</span>，
          扫码的人会看到预填好的邀请码。
          <Link href="/internal/members" className="link-red ml-1">
            查看现有成员
          </Link>
          。
        </p>
      </footer>
    </div>
  );
}
