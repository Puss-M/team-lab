import type { Metadata } from "next";
import Link from "next/link";
import { listMembers, publicProfile } from "@/lib/members/store";

export const metadata: Metadata = { title: "成员" };

export default async function MembersDirectoryPage() {
  const members = await listMembers();
  const visible = members
    .filter((member) => member.profile.visible)
    .map((member) => publicProfile(member));

  const byCohort = new Map<string, typeof visible>();
  for (const profile of visible) {
    const key = profile.cohort?.trim() || "未标注届别";
    const bucket = byCohort.get(key);
    if (bucket) bucket.push(profile);
    else byCohort.set(key, [profile]);
  }

  const cohorts = [...byCohort.entries()].sort(([a], [b]) =>
    b.localeCompare(a, "zh-CN")
  );

  return (
    <div>
      <header className="border-b border-ink pb-6">
        <p className="label">实验室 · Members</p>
        <h1 className="display-cn mt-3 text-[clamp(1.9rem,3.6vw,2.75rem)] text-ink">
          实验室的人
        </h1>
        <p className="mt-4 max-w-[560px] text-[14.5px] leading-[1.9] text-ink-2">
          每一位成员的公开档案。学弟学妹想知道某位前辈现在在做什么，从这里找。
        </p>
      </header>

      {cohorts.length === 0 ? (
        <p className="mt-8 text-[14px] text-ink-2">
          还没有人公开档案。
          <Link href="/internal/me" className="link-red mx-1">
            先写你自己的
          </Link>
          。
        </p>
      ) : (
        <div className="mt-8">
          {cohorts.map(([cohort, entries]) => (
            <section key={cohort} className="mb-10 last:mb-0">
              <h2 className="border-b border-rule pb-2 font-mono text-[10.5px] tracking-[0.02em] text-red">
                {cohort}
              </h2>
              <ul>
                {entries.map((entry) => (
                  <li key={entry.id} className="border-b border-rule">
                    <Link
                      href={`/internal/members/${entry.id}`}
                      className="group grid gap-x-4 gap-y-1.5 py-5 md:grid-cols-12"
                    >
                      <span className="text-[17px] leading-snug text-ink transition-colors group-hover:text-red md:col-span-3">
                        {entry.name}
                      </span>
                      <span className="text-[13px] leading-relaxed text-ink-2 md:col-span-4">
                        {[entry.program, entry.now].filter(Boolean).join(" · ") ||
                          "资料待完善"}
                      </span>
                      <span className="text-[12px] text-ink-3 md:col-span-3">
                        {entry.city
                          ? `${entry.city}${entry.country ? ` · ${entry.country}` : ""}`
                          : "—"}
                      </span>
                      <span className="label md:col-span-2 md:text-right">
                        {entry.links.length > 0 ? entry.links[0].label : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
