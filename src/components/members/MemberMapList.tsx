"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { placeLabel } from "@/lib/members/places";

export type DirectoryEntry = {
  id: string;
  name: string;
  cohort?: string;
  program?: string;
  city?: string;
  country?: string;
  lat?: number;
  lng?: number;
  bio?: string;
  now?: string;
  links: { label: string; href: string }[];
  role: "admin" | "member";
};

/** Groups members by country and city so the list reads like a roster. */
function groupByPlace(entries: DirectoryEntry[]) {
  const groups = new Map<string, DirectoryEntry[]>();
  for (const entry of entries) {
    const key = entry.city ? placeLabel({ city: entry.city, country: entry.country ?? "" }) : "未标注所在地";
    const bucket = groups.get(key);
    if (bucket) bucket.push(entry);
    else groups.set(key, [entry]);
  }
  return [...groups.entries()];
}

export default function MemberMapList({
  members,
  placedCount,
  total,
}: {
  members: DirectoryEntry[];
  placedCount: number;
  total: number;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return members;
    return members.filter((member) =>
      [member.name, member.city, member.country, member.program, member.cohort, member.now]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [members, query]);

  const groups = groupByPlace(filtered);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 border-b border-ink pb-2.5">
        <h2 className="label">成员索引</h2>
        <span className="label">
          {members.length} 人 · {placedCount} 个城市 / 共 {total} 位成员
        </span>
      </div>

      <div className="field mt-4">
        <label htmlFor="member-search" className="sr-only">
          搜索成员
        </label>
        <input
          id="member-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索姓名、城市或项目"
          autoComplete="off"
        />
      </div>

      <div className="mt-5 max-h-[420px] overflow-y-auto pr-1">
        {groups.length === 0 ? (
          <p className="py-6 text-[13px] text-ink-3">没有匹配的成员。</p>
        ) : (
          groups.map(([place, entries]) => (
            <section key={place} className="mb-6 last:mb-0">
              <p className="font-mono text-[10.5px] tracking-[0.02em] text-red">
                {place}
              </p>
              <ul className="mt-2">
                {entries.map((entry) => (
                  <li key={entry.id} className="border-b border-rule py-2.5">
                    <Link
                      href={`/internal/members/${entry.id}`}
                      className="group block"
                    >
                      <span className="text-[14px] text-ink transition-colors group-hover:text-red">
                        {entry.name}
                        {entry.role === "admin" ? (
                          <span className="ml-2 font-mono text-[9.5px] text-ink-3">
                            管理员
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-3">
                        {[entry.program, entry.cohort && `${entry.cohort} 届`, entry.now]
                          .filter(Boolean)
                          .join(" · ") || "资料待完善"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
