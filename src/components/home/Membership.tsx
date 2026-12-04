import Link from "next/link";
import { site } from "@/lib/site";
import Section from "./Section";

const looking = [
  "对市场如何运转有好奇心",
  "愿意写代码，也愿意把问题写清楚",
  "能稳定投入一个学期",
];

export default function Membership() {
  return (
    <Section
      id="join"
      cn="加入"
      en="Membership"
      note="每学期招新。先看我们在做什么，再决定要不要一起。"
    >
      <div className="grid gap-10 border-t border-ink pt-6 sm:grid-cols-2 sm:gap-12">
        <div>
          <p className="text-[15px] leading-[1.95] text-ink-2">
            我们是一个学生社团。每周有技术分享和项目例会，学期内跟着一个真实项目往前走；内部的地球地图和资料库只对受邀成员开放。
          </p>
          <p className="mt-4 text-[15px] leading-[1.95] text-ink-2">
            如果你已经在写代码，带着你的项目来；如果你刚开始，带着问题来。
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/join" className="btn btn-solid">
              索取邀请
            </Link>
            <a href={`mailto:${site.email}`} className="btn btn-line">
              写信给我们
            </a>
          </div>
        </div>

        <div>
          <p className="label">我们在找</p>
          <ul className="mt-4">
            {looking.map((item) => (
              <li
                key={item}
                className="flex items-baseline gap-3 border-b border-rule py-3.5 text-[14.5px] leading-relaxed text-ink-2"
              >
                <span aria-hidden="true" className="h-[5px] w-[5px] shrink-0 bg-red" />
                {item}
              </li>
            ))}
          </ul>

          <p className="mt-8 font-display text-[21px] italic leading-snug text-ink-2">
            “Igniting ideas, fostering collaboration.”
          </p>
        </div>
      </div>
    </Section>
  );
}
