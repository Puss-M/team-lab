import Link from "next/link";
import Section from "./Section";
import { listMembers } from "@/lib/members/store";
import { homeBase } from "@/lib/members/places";

/**
 * Public aggregate of where members are. Counts only — no names, no
 * coordinates — so the homepage can show the club's reach without exposing
 * the member directory, which stays behind the invite wall.
 */
export default async function Destinations() {
  const members = await listMembers();
  const visible = members.filter(
    (member) =>
      member.profile.visible &&
      typeof member.profile.lat === "number" &&
      member.profile.city
  );

  const byCountry = new Map<string, { count: number; cities: Set<string> }>();
  for (const member of visible) {
    const country = member.profile.country || "其他";
    const bucket = byCountry.get(country) ?? { count: 0, cities: new Set() };
    bucket.count += 1;
    bucket.cities.add(member.profile.city as string);
    byCountry.set(country, bucket);
  }

  const rows = [...byCountry.entries()].sort(([, a], [, b]) => b.count - a.count);
  const cities = new Set(visible.map((member) => member.profile.city)).size;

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
            {visible.length}
          </p>
          <p className="text-[13px] leading-relaxed text-ink-3">
            位成员在地图上
            <br />
            {cities} 个城市 · {rows.length} 个国家与地区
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
            {rows.map(([country, data]) => (
              <li
                key={country}
                className="grid grid-cols-12 items-baseline gap-3 border-b border-rule py-3.5"
              >
                <span className="col-span-5 text-[15px] text-ink sm:col-span-4">
                  {country}
                </span>
                <span className="col-span-5 truncate font-mono text-[11px] text-ink-3 sm:col-span-6">
                  {[...data.cities].slice(0, 4).join(" · ")}
                  {data.cities.size > 4 ? " …" : ""}
                </span>
                <span className="col-span-2 text-right font-mono text-[11px] text-ink-2">
                  {data.count}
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
