import type { Metadata } from "next";
import Link from "next/link";
import Mark from "@/components/brand/Mark";
import JoinForm from "@/components/join/JoinForm";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "加入",
  description:
    "Swift Coding Club 采用邀请制。想要邀请码，或者想合作，写信给我们。",
};

const steps = [
  {
    en: "Invitation",
    cn: "拿到邀请",
    body: "实验室空间是邀请制。现有成员或管理员会发一个邀请码（通常是一张二维码）给你。",
  },
  {
    en: "Account",
    cn: "建立账号",
    body: "用邀请码注册，填上姓名、邮箱和密码。第一个注册的人会成为管理员。",
  },
  {
    en: "Profile",
    cn: "写好档案",
    body: "补上你在哪里、现在做什么。填了城市，你就会出现在实验室的地球地图上。",
  },
];

export default function JoinPage() {
  return (
    <div className="container-page pb-10 pt-12 md:pt-16">
      <div className="flex items-center gap-2.5">
        <Mark size={7} />
        <p className="label">加入 · Membership</p>
      </div>

      <div className="mt-7 grid gap-14 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-6">
          <h1 className="display-cn text-[clamp(2.3rem,5vw,4.2rem)] leading-[1.24] text-ink">
            实验室空间是邀请制。
          </h1>
          <p className="mt-6 max-w-[470px] text-[15px] leading-[1.95] text-ink-2">
            内部的地球地图、成员档案和资料只对受邀成员开放。想进来，先和我们说一声——
            写清楚你最近在做什么，比什么都管用。
          </p>

          <ol className="mt-12 border-t border-ink">
            {steps.map((step, index) => (
              <li key={step.en} className="border-b border-rule py-5">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-[10px] text-red">
                    0{index + 1}
                  </span>
                  <h2 className="text-[15px] text-ink">{step.cn}</h2>
                  <span className="label">{step.en}</span>
                </div>
                <p className="mt-2 pl-7 text-[13.5px] leading-[1.85] text-ink-2">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>

          {/* The form on the right is the primary action. This CTA used to be
              a second solid black button competing with it; demoted to a line
              button so the screen has one clear主 action. */}
          <div className="mt-9 flex flex-wrap items-baseline gap-x-6 gap-y-3">
            <a href={`mailto:${site.email}`} className="btn btn-line btn-sm">
              或者直接写信
            </a>
            <Link href="/internal/signin" className="link-quiet text-[13px]">
              已经有账号？登录
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <div className="border-t border-ink pt-5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="display-cn text-[22px] text-ink">先聊聊</h2>
              <span className="label">Say hello</span>
            </div>
            <p className="label mt-2">
              提交后直接进管理员的收件箱，不会公开。
            </p>
            <JoinForm />
          </div>

          <p className="mt-10 text-[12px] leading-relaxed text-ink-3">
            已经拿到邀请码？
            <Link href="/internal/signup" className="link-red ml-1">
              直接注册账号
            </Link>
            。
          </p>
        </div>
      </div>
    </div>
  );
}
