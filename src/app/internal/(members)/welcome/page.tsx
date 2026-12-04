import type { Metadata } from "next";
import Link from "next/link";
import { currentMember } from "@/lib/members/session";

export const metadata: Metadata = { title: "欢迎" };

export default async function WelcomePage() {
  const member = await currentMember();
  const isNewAdmin = member?.role === "admin";

  return (
    <div className="max-w-[620px]">
      <p className="label">实验室 · Welcome</p>
      <h1 className="display-cn mt-4 text-[clamp(2.1rem,4vw,3rem)] leading-[1.28] text-ink">
        {member ? `${member.profile.name || member.name}，欢迎进来。` : "欢迎进来。"}
      </h1>
      <p className="mt-5 text-[15px] leading-[1.95] text-ink-2">
        你的账号已经建好了。建议先花两分钟把档案补上——填了城市，你就会出现在地球地图上；
        写了自我介绍，以后学弟学妹来找前辈时就能看到你。
      </p>

      <ol className="mt-9 border-t border-rule">
        <li className="border-b border-rule py-4">
          <Link href="/internal/me" className="group flex items-baseline gap-3">
            <span className="font-mono text-[10.5px] text-red">01</span>
            <span className="text-[15px] text-ink transition-colors group-hover:text-red">
              完善档案
            </span>
            <span className="label ml-auto">城市 · 自我介绍 · 链接</span>
          </Link>
        </li>
        <li className="border-b border-rule py-4">
          <Link href="/internal/feed" className="group flex items-baseline gap-3">
            <span className="font-mono text-[10.5px] text-red">02</span>
            <span className="text-[15px] text-ink transition-colors group-hover:text-red">
              发第一条新鲜事
            </span>
            <span className="label ml-auto">动态</span>
          </Link>
        </li>
        <li className="border-b border-rule py-4">
          <Link href="/internal/map" className="group flex items-baseline gap-3">
            <span className="font-mono text-[10.5px] text-red">03</span>
            <span className="text-[15px] text-ink transition-colors group-hover:text-red">
              看看大家在哪儿
            </span>
            <span className="label ml-auto">成员地图</span>
          </Link>
        </li>
        <li className="border-b border-rule py-4">
          <Link href="/internal/docs" className="group flex items-baseline gap-3">
            <span className="font-mono text-[10.5px] text-red">04</span>
            <span className="text-[15px] text-ink transition-colors group-hover:text-red">
              读内部资料
            </span>
            <span className="label ml-auto">入职 · 规范 · 排期</span>
          </Link>
        </li>
        {isNewAdmin ? (
          <li className="border-b border-rule py-4">
            <Link href="/internal/invites" className="group flex items-baseline gap-3">
              <span className="font-mono text-[10.5px] text-red">05</span>
              <span className="text-[15px] text-ink transition-colors group-hover:text-red">
                生成第一个邀请
              </span>
              <span className="label ml-auto">管理员</span>
            </Link>
          </li>
        ) : null}
      </ol>

      <div className="mt-9">
        <Link href="/internal/feed" className="btn btn-solid">
          进入实验室
        </Link>
      </div>
    </div>
  );
}
