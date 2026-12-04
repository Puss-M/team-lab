import type { Metadata } from "next";
import Link from "next/link";
import Mark from "@/components/brand/Mark";
import SignInForm from "@/components/members/SignInForm";
import { countMembers } from "@/lib/members/store";

export const metadata: Metadata = { title: "成员登录" };

export default async function SignInPage() {
  const empty = (await countMembers()) === 0;

  return (
    <div className="container-page flex min-h-[66vh] items-center py-16">
      <div className="w-full max-w-[420px]">
        <div className="flex items-center gap-2.5">
          <Mark size={7} />
          <p className="label">成员登录 · Member sign in</p>
        </div>

        <h1 className="display-cn mt-6 text-[36px] text-ink">进入实验室</h1>
        <p className="mt-4 text-[14px] leading-[1.95] text-ink-2">
          实验室空间采用邀请制。用注册时的邮箱和密码登录。
        </p>

        <SignInForm />

        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-4 border-t border-rule pt-5">
          <Link href="/internal/signup" className="link-quiet text-[13px]">
            有邀请码？注册账号
          </Link>
          <Link href="/" className="link-quiet text-[13px]">
            返回首页
          </Link>
        </div>

        {empty ? (
          <p className="mt-6 border-l-2 border-red pl-3 text-[12.5px] leading-relaxed text-ink-2">
            还没有任何成员账号。第一位注册者会自动成为管理员，无需邀请码。
          </p>
        ) : null}
      </div>
    </div>
  );
}
