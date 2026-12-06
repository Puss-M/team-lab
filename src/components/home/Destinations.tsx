import type { Metadata } from "next";
import Link from "next/link";
import Section from "./Section";
import { publicPlaces } from "@/lib/members/store";
import { homeBase } from "@/lib/members/places";

/**
 * Public aggregate of where members are. Counts only — no names, no
 * coordinates — so the homepage can show the club's reach without exposing
 * the member directory, which stays behind the invite wall.
 */
export default async function Destinations() {
  // Cached for 10 minutes; see publicPlaces() for why that is acceptable here.
  const { total, alumni, rows } = await publicPlaces();
  const cities = new Set(rows.flatMap((row) => row.cities)).size;
  const experiences = alumni;

  return (
    <Section
      id="destinations"
      cn="去向"
      en="Where we are"
      note="实验室成员目前所在的城市，汇总统计，不含个人姓名。"
    >
      <div className="border-t border-ink">
        <div className="flex flex-wrap items-baseline gap-x-10 gap-y-2 border-b border-rule py-4">
          <p className="font-display text-[clamp(2.4rem,4.5vw,3.4rem)] leading-none text-ink">
            {total}
          </p>
          <p className="text-[13px] leading-relaxed text-ink-3">
            位成员在地图上
            <br />
            {cities} 个城市 · {rows.length} 个国家与地区
            {experiences > 0 ? ` · ${experiences} 位校友` : ""}
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="py-8 text-[14px] leading-[1.9] text-ink-2">
            还没有成员标注所在地。内部地图从
            <Link href="/internal" className="link-red mx-1">
              成员区
            </Link>
            开始。
          </p>
        ) : (
          <ul>
            {rows.map((row) => (
              <li
                key={row.country}
                className="grid grid-cols-12 items-baseline gap-3 border-b border-rule py-3.5"
              >
                <span className="col-span-5 text-[15px] text-ink sm:col-span-4">
                  {row.country}
                </span>
                <span className="col-span-5 truncate font-mono text-[11px] text-ink-3 sm:col-span-6">
                  {row.cities.slice(0, 4).join(" · ")}
                  {row.cities.length > 4 ? " …" : ""}
                </span>
                <span className="col-span-2 text-right font-mono text-[11px] text-ink-2">
                  {row.count}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-6 label">
        起点 · {homeBase.city} {homeBase.country} · 成立于 2023
      </p>
    </Section>
  );
}
