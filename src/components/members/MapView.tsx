"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Globe, { type GlobePoint } from "./Globe";
import Avatar from "./Avatar";
import { placeLabel, type Place } from "@/lib/members/places";

export type MapPerson = {
  id: string;
  name: string;
  city?: string;
  country?: string;
  lat: number;
  lng: number;
  cohort?: string;
  now?: string;
  program?: string;
  avatar?: string;
  helpWith: string[];
};

/**
 * Map page shell: filters above, globe in the middle, matched people below.
 *
 * v0 drew every arc at once and put the roster in a scroll box on the right,
 * which on a phone meant the globe was the only thing visible. Now the list is
 * the primary reading surface and the globe is the overview above it.
 */
export default function MapView({
  people,
  home,
  total,
}: {
  people: MapPerson[];
  home: Place;
  total: number;
}) {
  const [cohort, setCohort] = useState<string | null>(null);
  const [onlyHelp, setOnlyHelp] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const cohorts = useMemo(
    () => [...new Set(people.map((person) => person.cohort).filter(Boolean) as string[])].sort((a, b) => b.localeCompare(a)),
    [people]
  );

  const filtered = useMemo(
    () =>
      people.filter((person) => {
        if (cohort && person.cohort !== cohort) return false;
        if (onlyHelp && person.helpWith.length === 0) return false;
        return true;
      }),
    [people, cohort, onlyHelp]
  );

  const points: GlobePoint[] = useMemo(
    () => [
      {
        id: "home",
        name: "SWUFE",
        city: home.city,
        country: home.country,
        lat: home.lat,
        lng: home.lng,
        home: true,
      },
      ...filtered.map((person) => ({
        id: person.id,
        name: person.name,
        city: person.city,
        country: person.country,
        lat: person.lat,
        lng: person.lng,
      })),
    ],
    [filtered, home]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, MapPerson[]>();
    for (const person of filtered) {
      const key = placeLabel({ city: person.city, country: person.country });
      const bucket = map.get(key);
      if (bucket) bucket.push(person);
      else map.set(key, [person]);
    }
    return [...map.entries()].sort(([, a], [, b]) => b.length - a.length);
  }, [filtered]);

  const highlighted = selected
    ? filtered.find((person) => person.id === selected)
    : undefined;

  return (
    <div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-mono text-[9.5px] text-ink-3">届别</span>
          {cohorts.slice(0, 8).map((year) => (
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
        <button
          type="button"
          onClick={() => setOnlyHelp((value) => !value)}
          aria-pressed={onlyHelp}
          className={`wb-tag${onlyHelp ? " is-on" : ""}`}
        >
          只看愿意帮忙的人
        </button>
        <span className="ml-auto font-mono text-[9.5px] text-ink-3">
          {filtered.length} 人 · {grouped.length} 个城市 / 共 {total} 位成员
        </span>
      </div>

      {/* The globe is an overview, not the main event: cap its width so the
          list of people stays in the same screenful. */}
      <div className="mx-auto mt-3 w-full max-w-[560px]">
        <Globe
          points={points}
          selectedId={selected ?? undefined}
          onSelect={(id) => setSelected(id === "home" ? null : id)}
        />
      </div>

      {highlighted ? (
        <Link
          href={`/internal/members/${highlighted.id}`}
          className="wb-person mt-3 flex items-center gap-3"
        >
          <Avatar name={highlighted.name} src={highlighted.avatar} size={34} />
          <div className="min-w-0">
            <p className="text-[13.5px] font-medium text-ink">{highlighted.name}</p>
            <p className="truncate text-[11.5px] text-ink-3">
              {[highlighted.now, placeLabel(highlighted)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className="ml-auto wb-quiet">打开主页 →</span>
        </Link>
      ) : null}

      {grouped.length === 0 ? (
        <p className="wb-empty">
          没有匹配的成员。
          <Link href="/internal/me" className="link-red mx-1">
            补一个城市
          </Link>
          就会出现在地球上。
        </p>
      ) : (
        grouped.map(([place, rows]) => (
          <section key={place} className="mt-5">
            <h2 className="flex items-baseline justify-between border-b border-rule pb-1.5">
              <span className="font-mono text-[10px] tracking-[0.03em] text-red">
                {place}
              </span>
              <span className="wb-quiet">{rows.length} 人</span>
            </h2>
            <ul>
              {rows.map((person) => (
                <li key={person.id}>
                  <Link href={`/internal/members/${person.id}`} className="wb-row group">
                    <Avatar name={person.name} src={person.avatar} size={28} className="mt-0.5" />
                    <div className="wb-row-main">
                      <p className="wb-row-name group-hover:text-red">
                        {person.name}
                        {person.cohort ? (
                          <span className="wb-row-meta ml-2">{person.cohort} 届</span>
                        ) : null}
                      </p>
                      <p className="wb-row-meta">
                        {[person.now, person.program].filter(Boolean).join(" · ") ||
                          "资料待完善"}
                      </p>
                      {person.helpWith.length > 0 ? (
                        <p className="wb-row-meta mt-0.5 text-red">
                          能帮：{person.helpWith.slice(0, 2).join(" / ")}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
