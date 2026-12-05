import type { Metadata } from "next";
import Link from "next/link";
import PasswordForm from "@/components/members/PasswordForm";
import { currentMember } from "@/lib/members/session";
import { stamp } from "@/lib/format";

export const metadata: Metadata = { title: "账号安全" };

export default async function SettingsPage() {
  const member = await currentMember();
  if (!member) return null;

  return (
    <div className="max-w-[720px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Account</p>
        <h1 className="wb-title">账号安全</h1>
        <p className="wb-lede">
          邮箱和密码。忘记密码时找管理员重置，系统不会发邮件——这里没有邮件服务。
        </p>
      </header>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">账号</h2>
        </div>
        <dl className="mt-2">
          {[
            ["邮箱", member.email],
            ["身份", member.role === "admin" ? "管理员" : "成员"],
            ["加入于", stamp(member.createdAt)],
          ].map(([key, value]) => (
            <div key={key} className="flex items-baseline justify-between border-b border-rule py-2">
              <dt className="wb-quiet">{key}</dt>
              <dd className="text-[12.5px] text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="wb-hint">
          要换邮箱请找管理员——邮箱是登录凭据，不能自助修改。
        </p>
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">修改密码</h2>
        </div>
        <PasswordForm />
      </section>

      <section className="wb-section">
        <div className="wb-section-head">
          <h2 className="wb-section-title">离开</h2>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href="/internal/signout" className="wb-btn wb-btn-quiet wb-btn-sm">
            退出登录
          </a>
          <Link href="/internal/me" className="wb-btn wb-btn-quiet wb-btn-sm">
            回到档案
          </Link>
        </div>
        <p className="wb-hint">
          账号是邀请制，不会自动过期。毕业之后仍然可以登录，只是档案里的状态会变成「校友」。
        </p>
      </section>
    </div>
  );
}
