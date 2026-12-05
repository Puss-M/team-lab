import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { currentMember } from "@/lib/members/session";
import { setupProgress } from "@/lib/members/store";
import { places } from "@/lib/members/places";
import SetupWizard from "@/components/members/SetupWizard";

export const metadata: Metadata = { title: "设置档案" };

export default async function SetupPage() {
  const member = await currentMember();
  if (!member) redirect("/internal/signin");

  const progress = setupProgress(member.profile);

  return (
    <div className="max-w-[760px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Setup</p>
        <h1 className="wb-title">把你的档案填上</h1>
        <p className="wb-lede">
          分五步，大概三分钟。填完你的个人主页就建好了，也会出现在「找人」和地球上。
          不想填的内容可以跳过，之后随时回来改。
        </p>
        <p className="wb-quiet mt-2">
          已完成 {progress.done}/{progress.total}
        </p>
      </header>

      <SetupWizard
        member={{
          id: member.id,
          email: member.email,
          profile: member.profile,
        }}
        places={places}
        initialProgress={progress}
      />

      <p className="mt-8 border-t border-rule pt-3 text-[12px] leading-relaxed text-ink-3">
        已经有档案了？
        <Link href="/internal/me" className="link-red ml-1">
          去编辑页
        </Link>
        ，或者直接
        <Link href="/internal" className="link-red mx-1">
          回到首页
        </Link>
        。
      </p>
    </div>
  );
}
