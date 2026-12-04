import type { Metadata } from "next";
import Link from "next/link";
import Mark from "@/components/brand/Mark";
import SignUpForm from "@/components/members/SignUpForm";
import { countMembers, findInvite, inviteStatus } from "@/lib/members/store";

export const metadata: Metadata = { title: "注册" };

type Props = { searchParams: Promise<{ code?: string }> };

export default async function SignUpPage({ searchParams }: Props) {
  const { code } = await searchParams;
  const empty = (await countMembers()) === 0;

  const invite = code ? await findInvite(code) : undefined;
  const status = invite ? inviteStatus(invite) : undefined;
  const problem =
    invite && status !== "open"
      ? status === "revoked"
        ? "这个邀请码已被撤销。"
        : status === "expired"
          ? "这个邀请码已过期。"
          : "这个邀请码的名额已用完。"
      : undefined;

  return (
    <div className="container-page flex min-h-[66vh] items-center py-16">
      <div className="w-full max-w-[440px]">
        <div className="flex items-center gap-2.5">
          <Mark size={7} />
          <p className="label">注册 · Join the lab</p>
        </div>

        <h1 className="display-cn mt-6 text-[36px] leading-[1.3] text-ink">
          {empty ? "建立第一个账号" : "用邀请码注册"}
        </h1>
        <p className="mt-4 text-[14px] leading-[1.95] text-ink-2">
          {empty
            ? "目前还没有任何账号。你注册的这一个是管理员账号，之后由你生成邀请给其他成员。"
            : "邀请码由管理员发放。注册后即可进入实验室的成员地图和内部资料。"}
        </p>

        {invite && status === "open" ? (
          <p className="mt-5 border-l-2 border-ink pl-3 text-[12.5px] leading-relaxed text-ink-2">
            邀请码 <span className="font-mono">{invite.code}</span>
            {invite.note ? ` · ${invite.note}` : ""}
            {" · "}剩余 {invite.seats - invite.used} 个名额
          </p>
        ) : null}

        {problem ? (
          <p role="alert" className="mt-5 border-l-2 border-red pl-3 text-[13px] text-ink-2">
            {problem}请联系管理员要一个新的邀请。
          </p>
        ) : null}

        <SignUpForm
          defaultCode={code ?? ""}
          codeLocked={!!invite && status === "open"}
          needsCode={!empty}
          disabled={!!problem}
        />

        <div className="mt-8 flex flex-wrap items-baseline justify-between gap-4 border-t border-rule pt-5">
          <Link href="/internal/signin" className="link-quiet text-[13px]">
            已有账号？登录
          </Link>
          <Link href="/" className="link-quiet text-[13px]">
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
}
