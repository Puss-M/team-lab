"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { geoOrthographic, geoPath, geoGraticule10 } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import landTopo from "world-atlas/land-110m.json";

export type GlobePoint = {
  id: string;
  name: string;
  city?: string;
  country?: string;
  lat: number;
  lng: number;
  /** Home base gets a different mark and is excluded from arcs. */
  home?: boolean;
};

const W = 560;
const R = 262;

const land = feature(
  landTopo as unknown as Topology,
  (landTopo as unknown as Topology).objects.land as GeometryCollection
);

/** Shortest-path great circle between two points, as an SVG path string. */
function arcPath(
  projection: ReturnType<typeof geoOrthographic>,
  from: [number, number],
  to: [number, number]
): string | null {
  const interpolate = (t: number): [number, number] => {
    const [l0, p0] = from;
    const [l1, p1] = to;
    const d =
      2 *
      Math.asin(
        Math.sqrt(
          Math.sin((p1 - p0) / 2) ** 2 +
            Math.cos(p0) * Math.cos(p1) * Math.sin((l1 - l0) / 2) ** 2
        )
      );
    if (d === 0) return from;
    const a = Math.sin((1 - t) * d) / Math.sin(d);
    const b = Math.sin(t * d) / Math.sin(d);
    const x =
      a * Math.cos(p0) * Math.cos(l0) + b * Math.cos(p1) * Math.cos(l1);
    const y =
      a * Math.cos(p0) * Math.sin(l0) + b * Math.cos(p1) * Math.sin(l1);
    const z = a * Math.sin(p0) + b * Math.sin(p1);
    return [
      (Math.atan2(y, x) * 180) / Math.PI,
      (Math.atan2(z, Math.sqrt(x * x + y * y)) * 180) / Math.PI,
    ];
  };

  const steps = 60;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const projected = projection(interpolate(i / steps));
    // A null projection means the segment crossed behind the horizon.
    if (!projected) return null;
    points.push(projected as [number, number]);
  }
  return `M${points.map((point) => point.join(",")).join("L")}`;
}

/**
 * Rotation that puts a set of longitudes on the front.
 *
 * v0 used a fixed -104° so the globe opened facing Chengdu, which pushed the
 * New York / Boston / College Park cluster to the edge. Now the opening view is
 * derived from where people actually are: a circular mean of longitudes picks
 * the hemisphere, and the mean latitude is clamped so the poles do not flatten
 * the projection.
 */
function openingRotation(points: GlobePoint[]): [number, number, number] {
  if (points.length === 0) return [-104, -20, 0];
  let x = 0;
  let y = 0;
  let latSum = 0;
  for (const point of points) {
    const radians = (point.lng * Math.PI) / 180;
    x += Math.cos(radians);
    y += Math.sin(radians);
    latSum += point.lat;
  }
  // When the mean vector nearly cancels (members spread evenly around the
  // globe) the angle is meaningless; fall back to the densest cluster instead.
  const magnitude = Math.sqrt(x * x + y * y) / points.length;
  let lng: number;
  if (magnitude < 0.25) {
    // Pick the longitude with the most neighbours within ±40°.
    let best = points[0].lng;
    let bestCount = -1;
    for (const point of points) {
      let count = 0;
      for (const other of points) {
        let delta = Math.abs(other.lng - point.lng);
        if (delta > 180) delta = 360 - delta;
        if (delta <= 40) count += 1;
      }
      if (count > bestCount) {
        bestCount = count;
        best = point.lng;
      }
    }
    lng = best;
  } else {
    lng = (Math.atan2(y, x) * 180) / Math.PI;
  }
  const lat = Math.max(-45, Math.min(55, latSum / points.length));
  return [-lng, -lat, 0];
}

/** Same-city members share one dot and get a count instead of a pile-up. */
type Cluster = GlobePoint & { members: GlobePoint[] };

function cluster(points: GlobePoint[]): Cluster[] {
  const map = new Map<string, Cluster>();
  for (const point of points) {
    const key = `${point.lat.toFixed(1)},${point.lng.toFixed(1)}`;
    const existing = map.get(key);
    if (existing) existing.members.push(point);
    else map.set(key, { ...point, members: [point] });
  }
  return [...map.values()];
}

export default function Globe({
  points,
  selectedId,
  onSelect,
  focus,
  showArcs,
}: {
  points: GlobePoint[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  /** Centre the globe on this point at mount (a profile page). */
  focus?: [number, number];
  /** Draw connection arcs from the home base. Off by default on profiles. */
  showArcs?: boolean;
}) {
  const initial = useMemo<[number, number, number]>(() => {
    if (focus) return [-focus[0], -focus[1], 0];
    return openingRotation(points.filter((point) => !point.home));
  }, [focus, points]);

  const [rotation, setRotation] = useState<[number, number, number]>(initial);
  const dragging = useRef<{ x: number; y: number; start: [number, number, number] } | null>(
    null
  );
  const frame = useRef<number | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  // With no explicit focus, re-centre when the data changes (filters, search).
  const signature = useMemo(
    () => points.map((point) => point.id).sort().join("|"),
    [points]
  );
  useEffect(() => {
    if (focus) return;
    setRotation(openingRotation(points.filter((point) => !point.home)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, focus]);

  useEffect(() => {
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

  const projection = useMemo(() => {
    return geoOrthographic()
      .scale(R)
      .translate([W / 2, W / 2])
      .rotate(rotation)
      .clipAngle(90);
  }, [rotation]);

  const path = useMemo(() => geoPath(projection), [projection]);
  const landPath = useMemo(() => path(land as never) ?? "", [path]);
  const graticulePath = useMemo(() => path(geoGraticule10()) ?? "", [path]);

  const clusters = useMemo(() => cluster(points), [points]);

  // Visible points only: d3's projection returns null behind the horizon.
  const placed = useMemo(
    () =>
      clusters
        .map((point) => {
          const xy = projection([point.lng, point.lat]);
          return xy ? { ...point, xy } : null;
        })
        .filter(
          (point): point is Cluster & { xy: [number, number] } => point !== null
        ),
    [clusters, projection]
  );

  const home = points.find((point) => point.home);
  const arcs = useMemo(() => {
    if (!home || showArcs === false || focus) return [];
    return placed
      .filter((point) => !point.home)
      .map((point) => ({
        id: point.id,
        d: arcPath(projection, [home.lng, home.lat], [point.lng, point.lat]),
      }))
      .filter((arc) => arc.d !== null);
  }, [placed, projection, home, showArcs, focus]);

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    (event.target as Element).setPointerCapture?.(event.pointerId);
    dragging.current = { x: event.clientX, y: event.clientY, start: rotation };
    setGrabbing(true);
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const drag = dragging.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const scale = 0.32;
      setRotation([
        drag.start[0] + dx * scale,
        Math.max(-80, Math.min(80, drag.start[1] - dy * scale)),
        0,
      ]);
    });
  }

  function onPointerUp() {
    dragging.current = null;
    setGrabbing(false);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const step = event.shiftKey ? 20 : 6;
    if (event.key === "ArrowLeft") setRotation((r) => [r[0] - step, r[1], 0]);
    else if (event.key === "ArrowRight") setRotation((r) => [r[0] + step, r[1], 0]);
    else if (event.key === "ArrowUp")
      setRotation((r) => [r[0], Math.min(80, r[1] + step), 0]);
    else if (event.key === "ArrowDown")
      setRotation((r) => [r[0], Math.max(-80, r[1] - step), 0]);
    else return;
    event.preventDefault();
  }

  return (
    <figure className="relative">
      <svg
        viewBox={`0 0 ${W} ${W}`}
        className={`block h-auto w-full touch-none select-none ${
          grabbing ? "cursor-grabbing" : "cursor-grab"
        }`}
        role="application"
        aria-label="成员所在地球。方向键旋转，Tab 可逐个选中成员。"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <defs>
          <clipPath id="globe-clip">
            <circle cx={W / 2} cy={W / 2} r={R} />
          </clipPath>
          <radialGradient id="globe-shade" cx="38%" cy="32%" r="78%">
            <stop offset="0%" stopColor="#fbfbf6" />
            <stop offset="72%" stopColor="#f1f1ea" />
            <stop offset="100%" stopColor="#e2e2d8" />
          </radialGradient>
        </defs>

        <circle
          cx={W / 2}
          cy={W / 2}
          r={R}
          fill="url(#globe-shade)"
          stroke="var(--rule-strong)"
          strokeWidth="1"
        />

        <g clipPath="url(#globe-clip)">
          <path d={graticulePath} fill="none" stroke="var(--rule)" strokeWidth="0.6" />
          <path
            d={landPath}
            fill="var(--paper-2)"
            stroke="var(--ink-3)"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />

          {arcs.map((arc) => (
            <path
              key={arc.id}
              d={arc.d as string}
              fill="none"
              stroke="var(--red)"
              strokeWidth="0.75"
              strokeOpacity="0.35"
              strokeLinecap="round"
            />
          ))}

          {placed.map((point) => {
            const [x, y] = point.xy;
            const isSelected =
              point.id === selectedId ||
              point.members.some((item) => item.id === selectedId);
            const isHome = point.home;
            const count = point.members.length;
            return (
              <g
                key={point.id}
                transform={`translate(${x},${y})`}
                className="cursor-pointer"
                onClick={() => onSelect?.(point.id)}
                role="button"
                tabIndex={0}
                aria-label={`${point.name}${point.city ? `，${point.city}` : ""}${
                  count > 1 ? `，共 ${count} 人` : ""
                }`}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect?.(point.id);
                  }
                }}
              >
                {isHome ? (
                  <>
                    <circle r="4" fill="var(--ink)" />
                    <circle r="8.5" fill="none" stroke="var(--ink)" strokeWidth="0.8" />
                  </>
                ) : (
                  <circle
                    r={isSelected ? 5 : count > 1 ? 4.4 : 3.2}
                    fill="var(--red)"
                    stroke="var(--paper)"
                    strokeWidth="1.2"
                  />
                )}
                {count > 1 && !isHome ? (
                  <text
                    x="8"
                    y="3"
                    fontSize="8"
                    fontFamily="var(--type-mono)"
                    fill="var(--red)"
                  >
                    {count}
                  </text>
                ) : null}
                {isSelected ? (
                  <circle
                    r="11"
                    fill="none"
                    stroke="var(--red)"
                    strokeWidth="0.8"
                    strokeOpacity="0.6"
                  />
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>

      <figcaption className="mt-2 flex items-start justify-between gap-4">
        <span className="wb-quiet">
          拖动或方向键旋转 · {placed.length}/{clusters.length} 个位置可见
        </span>
        <span className="wb-quiet whitespace-nowrap">正交投影</span>
      </figcaption>
    </figure>
  );
}
