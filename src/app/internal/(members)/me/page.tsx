import type { Metadata } from "next";
import Link from "next/link";
import Avatar from "@/components/members/Avatar";
import ProfileEditor from "@/components/members/ProfileEditor";
import { currentMember } from "@/lib/members/session";
import { setupProgress } from "@/lib/members/store";

export const metadata: Metadata = { title: "我的档案" };

type Props = { searchParams: Promise<{ done?: string }> };

export default async function MyProfilePage({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) return null;

  const { done } = await searchParams;
  const progress = setupProgress(member.profile);
  const incomplete = progress.done < progress.total;
  const name = member.profile.name || member.name;

  return (
    <div className="max-w-[720px]">
      <header className="wb-head">
        <p className="wb-eyebrow">实验室 · Profile</p>
        <h1 className="wb-title">我的档案</h1>
        <p className="wb-lede">
          这些内容会出现在「找人」、你的个人主页和地球上。别人从这里决定要不要向你求助。
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Avatar
            name={name}
            src={member.profile.avatar ? `/internal/avatars/${member.id}?v=${encodeURIComponent(member.profile.avatar)}` : undefined}
            size={40}
          />
          <Link href={`/internal/members/${member.id}`} className="link-red text-[12.5px]">
            查看我的主页
          </Link>
          <span className="wb-quiet">
            完成度 {progress.done}/{progress.total}
          </span>
          <Link href="/internal/settings" className="wb-quiet ml-auto hover:text-red">
            账号与密码 →
          </Link>
        </div>

        {done ? (
          <p className="wb-ok mt-3" role="status">
            档案已生成，已经在「找人」里了。
          </p>
        ) : incomplete ? (
          <p className="mt-3 border-l-2 border-rule-strong pl-3 text-[12px] leading-relaxed text-ink-3">
            还差{progress.nextLabel}。
            <Link href="/internal/setup" className="link-red mx-1">
              用引导式设置
            </Link>
            一步步补，也可以直接在下面填。
          </p>
        ) : null}
      </header>

      <ProfileEditor
        member={{
          id: member.id,
          email: member.email,
          name,
          avatar: member.profile.avatar
            ? `/internal/avatars/${member.id}`
            : undefined,
          profile: member.profile,
        }}
      />
    </div>
  );
}
