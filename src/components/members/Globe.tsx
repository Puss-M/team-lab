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

const W = 520;
const R = 244;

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

  const steps = 48;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const projected = projection(interpolate(i / steps));
    // A null projection means the segment crossed behind the horizon.
    if (!projected) return null;
    points.push(projected as [number, number]);
  }
  return `M${points.map((point) => point.join(",")).join("L")}`;
}

export default function Globe({
  points,
  selectedId,
  onSelect,
}: {
  points: GlobePoint[];
  selectedId?: string;
  onSelect?: (id: string) => void;
}) {
  const [rotation, setRotation] = useState<[number, number, number]>([-104, -24, 0]);
  const dragging = useRef<{ x: number; y: number; start: [number, number, number] } | null>(
    null
  );
  const frame = useRef<number | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  useEffect(() => {
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

  const projection = useMemo(() => {
    const proj = geoOrthographic()
      .scale(R)
      .translate([W / 2, W / 2])
      .rotate(rotation)
      .clipAngle(90);
    return proj;
  }, [rotation]);

  const path = useMemo(() => geoPath(projection), [projection]);

  const landPath = useMemo(() => path(land as never) ?? "", [path]);
  const graticulePath = useMemo(
    () => path(geoGraticule10()) ?? "",
    [path]
  );

  // Visible points only: d3's projection returns null behind the horizon.
  const placed = useMemo(
    () =>
      points
        .map((point) => {
          const xy = projection([point.lng, point.lat]);
          return xy ? { ...point, xy } : null;
        })
        .filter((point): point is GlobePoint & { xy: [number, number] } =>
          point !== null
        ),
    [points, projection]
  );

  const home = points.find((point) => point.home);
  const arcs = useMemo(() => {
    if (!home) return [];
    return placed
      .filter((point) => !point.home)
      .map((point) => ({
        id: point.id,
        d: arcPath(projection, [home.lng, home.lat], [point.lng, point.lat]),
      }))
      .filter((arc) => arc.d !== null);
  }, [placed, projection, home]);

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

          {/* Great-circle connections from the home base */}
          {arcs.map((arc) => (
            <path
              key={arc.id}
              d={arc.d as string}
              fill="none"
              stroke="var(--red)"
              strokeWidth="0.9"
              strokeOpacity="0.5"
              strokeLinecap="round"
            />
          ))}

          {/* Member marks */}
          {placed.map((point) => {
            const [x, y] = point.xy;
            const isSelected = point.id === selectedId;
            const isHome = point.home;
            return (
              <g
                key={point.id}
                transform={`translate(${x},${y})`}
                className="cursor-pointer"
                onClick={() => onSelect?.(point.id)}
                role="button"
                tabIndex={0}
                aria-label={`${point.name}${point.city ? `，${point.city}` : ""}`}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect?.(point.id);
                  }
                }}
              >
                {isHome ? (
                  <>
                    <circle r="4.5" fill="var(--ink)" />
                    <circle r="9" fill="none" stroke="var(--ink)" strokeWidth="0.8" />
                  </>
                ) : (
                  <circle
                    r={isSelected ? 4.5 : 3.2}
                    fill="var(--red)"
                    stroke="var(--paper)"
                    strokeWidth="1.2"
                  />
                )}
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

      <figcaption className="mt-3 flex items-start justify-between gap-4">
        <span className="label">
          拖动或按方向键旋转 · {placed.length}/{points.length} 人当前可见
        </span>
        <span className="label whitespace-nowrap">等距正交投影</span>
      </figcaption>
    </figure>
  );
}
