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
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Invites</p>
        <h1 className="wb-title">邀请</h1>
        <p className="wb-lede">
          生成邀请码或二维码发给同学。每个人用它注册一次，名额用完即失效。
          第一个注册的人自动成为管理员。
        </p>
      </header>

      <InviteManager invites={invites} />

      <footer className="mt-8 border-t border-rule pt-3">
        <p className="wb-hint">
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
