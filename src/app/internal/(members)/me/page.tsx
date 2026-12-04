import type { Metadata } from "next";
import { currentMember } from "@/lib/members/session";
import { places } from "@/lib/members/places";
import ProfileForm from "@/components/members/ProfileForm";

export const metadata: Metadata = { title: "我的档案" };

export default async function MyProfilePage() {
  const member = await currentMember();
  if (!member) return null;

  return (
    <div className="max-w-[680px]">
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Profile</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          我的档案
        </h1>
        <p className="mt-4 text-[14.5px] leading-[1.9] text-ink-2">
          这些内容会出现在成员目录和地球地图上。学弟学妹来找前辈时，看到的就是这里写的东西。
        </p>
      </header>

      <ProfileForm
        member={{
          email: member.email,
          profile: member.profile,
        }}
        places={places}
      />
    </div>
  );
}
