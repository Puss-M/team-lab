"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Avatar from "./Avatar";
import type { PublicProfile } from "@/lib/members/store";

/**
 * The directory as a finding tool, not a table.
 *
 * Juniors arrive with a question ("who went to Maryland", "who can look at my
 * CV"), so the primary controls are 能帮 / 去哪 / 届别 filters and one search
 * box that covers name, place, school and tags. Results are cards with faces —
 * a directory of names is not how anyone decides who to write to.
 */

const cohorts = (rows: PublicProfile[]) =>
  [...new Set(rows.map((row) => row.cohort).filter(Boolean) as string[])].sort(
    (a, b) => b.localeCompare(a)
  );

const cities = (rows: PublicProfile[]) =>
  [...new Set(rows.map((row) => row.city).filter(Boolean) as string[])].sort(
    (a, b) => a.localeCompare(b, "zh-CN")
  );

export default function DirectoryList({ rows }: { rows: PublicProfile[] }) {
  const [help, setHelp] = useState<string | null>(null);
  const [cohort, setCohort] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showAllTags, setShowAllTags] = useState(false);

  const allHelp = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      for (const tag of row.helpWith) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort(
      ([a, x], [b, y]) => y - x || a.localeCompare(b, "zh-CN")
    );
  }, [rows]);

  const activeFilters =
    (help ? 1 : 0) + (cohort ? 1 : 0) + (place ? 1 : 0) + (query.trim() ? 1 : 0);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (help && !row.helpWith.includes(help)) return false;
      if (cohort && row.cohort !== cohort) return false;
      if (place && row.city !== place) return false;
      if (!needle) return true;
      return [
        row.name,
        row.headline,
        row.program,
        row.now,
        row.city,
        row.country,
        ...row.interests,
        ...row.skills,
        ...row.helpWith,
        ...row.education.map((edu) => edu.school),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [rows, help, cohort, place, query]);

  const visibleTags = showAllTags ? allHelp : allHelp.slice(0, 12);

  function clear() {
    setHelp(null);
    setCohort(null);
    setPlace(null);
    setQuery("");
  }

  return (
    <div>
      <div className="mt-4 flex items-center gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="姓名、学校、城市、方向…"
          aria-label="搜索成员"
          className="wb-input min-w-0 flex-1"
        />
        <span className="shrink-0 font-mono text-[10px] text-ink-3">
          {filtered.length} 人
        </span>
      </div>

      {allHelp.length > 0 ? (
        <div className="mt-3">
          <p className="font-mono text-[9.5px] tracking-[0.04em] text-ink-3">
            需要帮助？按「能帮什么」筛
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {visibleTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => setHelp(help === tag ? null : tag)}
                aria-pressed={help === tag}
                className={`wb-tag${help === tag ? " is-on" : ""}`}
              >
                {tag}
                <span className="font-mono text-[9px] opacity-60">{count}</span>
              </button>
            ))}
            {allHelp.length > 12 ? (
              <button
                type="button"
                onClick={() => setShowAllTags((value) => !value)}
                className="wb-tag wb-tag-quiet"
              >
                {showAllTags ? "收起" : `还有 ${allHelp.length - 12} 个`}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-mono text-[9.5px] text-ink-3">届别</span>
          {cohorts(rows)
            .slice(0, 8)
            .map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => setCohort(cohort === year ? null : year)}
                aria-pressed={cohort === year}
                className={`text-[11.5px] transition-colors ${
                  cohort === year ? "text-red" : "text-ink-3 hover:text-red"
                }`}
              >
                {year}
              </button>
            ))}
        </div>
        {cities(rows).length > 2 ? (
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-mono text-[9.5px] text-ink-3">城市</span>
            {cities(rows)
              .slice(0, 8)
              .map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => setPlace(place === city ? null : city)}
                  aria-pressed={place === city}
                  className={`text-[11.5px] transition-colors ${
                    place === city ? "text-red" : "text-ink-3 hover:text-red"
                  }`}
                >
                  {city}
                </button>
              ))}
          </div>
        ) : null}
        {activeFilters > 0 ? (
          <button
            type="button"
            onClick={clear}
            className="ml-auto font-mono text-[9.5px] text-ink-3 underline hover:text-red"
          >
            清空 ({activeFilters})
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <p className="wb-empty">
          没有匹配的人。试试只按一个条件筛，或者
          <Link href="/internal/map" className="link-red mx-1">
            在地球上找
          </Link>
          。
        </p>
      ) : (
        <ul className="wb-people mt-4">
          {filtered.map((row) => (
            <li key={row.id}>
              <Link href={`/internal/members/${row.id}`} className="wb-person group">
                <div className="wb-person-top">
                  <Avatar name={row.name} src={row.avatar} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline gap-2">
                      <span className="text-[14px] font-medium text-ink group-hover:text-red">
                        {row.name}
                      </span>
                      {row.cohort ? (
                        <span className="font-mono text-[9.5px] text-ink-3">
                          {row.cohort} 届
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-[11.5px] text-ink-3">
                      {[row.now, row.city].filter(Boolean).join(" · ") || row.program || "资料待完善"}
                    </p>
                  </div>
                </div>

                {row.headline ? (
                  <p className="mt-2 text-[12.5px] leading-relaxed text-ink-2">
                    {row.headline}
                  </p>
                ) : null}

                {row.helpWith.length > 0 ? (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-red">
                    能帮：{row.helpWith.slice(0, 3).join(" / ")}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
