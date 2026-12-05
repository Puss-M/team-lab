/**
 * Figure 1 — a schematic dual moving-average crossover.
 * The series is synthetic and labelled as such; the moving averages and the
 * crossover markers are computed from it so the chart stays internally honest.
 */

const SERIES = [
  100, 103, 101, 106, 110, 108, 113, 117, 114, 119, 123, 120, 116, 110, 113, 108,
  102, 97, 92, 96, 91, 88, 93, 99, 97, 103, 109, 114, 119, 116, 122, 128, 126,
  132, 137, 134, 140, 146, 142, 149, 154, 151, 157, 162, 159, 165, 170, 174,
];

const W = 600;
const H = 420;
const LEFT = 46;
const RIGHT = 22;
const TOP = 52;
const BOTTOM = 40;
const MIN = 84;
const MAX = 180;

const x = (index: number) =>
  LEFT + (index / (SERIES.length - 1)) * (W - LEFT - RIGHT);
const y = (value: number) =>
  TOP + ((MAX - value) / (MAX - MIN)) * (H - TOP - BOTTOM);

function movingAverage(values: number[], period: number): (number | null)[] {
  return values.map((_, index) => {
    if (index < period - 1) return null;
    const window = values.slice(index - period + 1, index + 1);
    return window.reduce((sum, value) => sum + value, 0) / period;
  });
}

function toPoints(values: (number | null)[]) {
  return values
    .map((value, index) =>
      value === null ? null : `${x(index).toFixed(1)},${y(value).toFixed(1)}`
    )
    .filter((point): point is string => point !== null)
    .join(" ");
}

const fast = movingAverage(SERIES, 4);
const slow = movingAverage(SERIES, 12);

const crossovers: { index: number; direction: "golden" | "death" }[] = [];
for (let index = 1; index < SERIES.length; index += 1) {
  const previousGap =
    fast[index - 1] !== null && slow[index - 1] !== null
      ? (fast[index - 1] as number) - (slow[index - 1] as number)
      : null;
  const gap =
    fast[index] !== null && slow[index] !== null
      ? (fast[index] as number) - (slow[index] as number)
      : null;
  if (previousGap === null || gap === null) continue;
  if (previousGap <= 0 && gap > 0) crossovers.push({ index, direction: "golden" });
  if (previousGap >= 0 && gap < 0) crossovers.push({ index, direction: "death" });
}

const yTicks = [90, 110, 130, 150, 170];
const years = [
  { index: 0, label: "2020" },
  { index: 12, label: "2021" },
  { index: 24, label: "2022" },
  { index: 36, label: "2023" },
  { index: 47, label: "2024" },
];

const lastIndex = SERIES.length - 1;
const lastValue = SERIES[lastIndex];

const zone =
  crossovers.length >= 2
    ? {
        left: x(crossovers[0].index),
        right: x(crossovers[1].index),
        mid: (x(crossovers[0].index) + x(crossovers[1].index)) / 2,
      }
    : null;

const annotations = crossovers.slice(0, 2).map((crossing, order) => {
  const cx = x(crossing.index);
  // Both series share this value at a crossing, so one mapping is enough.
  const crossingPrice =
    ((fast[crossing.index] as number) + (slow[crossing.index] as number)) / 2;
  // The elbow and label are offsets in PIXELS from the crossing point. v0 added
  // them straight to the raw price (~114), which put the callouts roughly 175px
  // above the lines they annotate — the labels floated off the chart. Map the
  // price to pixels first, then offset.
  const cy = y(crossingPrice);
  const isDeath = crossing.direction === "death";
  return {
    cx,
    cy,
    label: isDeath ? "死叉" : "金叉",
    anchor: isDeath ? "end" : "start",
    labelX: isDeath ? cx - 34 : cx + 40,
    labelY: cy - 26,
    elbowX: isDeath ? cx - 12 : cx + 14,
    elbowY: cy - 14,
    order,
  };
});

export default function MaFigure() {
  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="ma-figure block h-auto w-full text-ink"
        role="img"
        aria-labelledby="figure-1-title figure-1-desc"
      >
        <title id="figure-1-title">双均线交叉示意图</title>
        <desc id="figure-1-desc">
          归一化价格在 2020 至 2024 年间先上涨，快线下穿慢线后进入回撤，随后上穿慢线并持续走高。数据为示意，不是实盘。
        </desc>

        <rect
          x="0.5"
          y="0.5"
          width={W - 1}
          height={H - 1}
          fill="var(--paper)"
          stroke="var(--rule)"
        />

        {/* Header */}
        <text
          x="16"
          y="21"
          className="font-mono"
          fontSize="10.5"
          fill="var(--ink)"
        >
          图 1 / 双均线交叉
        </text>
        <text
          x={W - 16}
          y="21"
          textAnchor="end"
          className="font-mono"
          fontSize="9.5"
          fill="var(--ink-3)"
        >
          示意 · schematic
        </text>
        <line x1="1" y1="32" x2={W - 1} y2="32" stroke="var(--rule)" />

        {/* Drawdown band between the two crossovers */}
        {zone && (
          <g className="animate-fade" style={{ animationDelay: "0.9s" }}>
            <rect
              x={zone.left}
              y={TOP}
              width={zone.right - zone.left}
              height={H - TOP - BOTTOM}
              fill="var(--red)"
              opacity="0.035"
            />
            <text
              x={zone.mid}
              y={TOP + 13}
              textAnchor="middle"
              className="font-mono"
              fontSize="9"
              fill="var(--ink-3)"
            >
              回撤区间
            </text>
          </g>
        )}

        {/* Grid + y axis */}
        {yTicks.map((tick) => (
          <g key={tick}>
            <line
              x1={LEFT}
              y1={y(tick)}
              x2={W - RIGHT}
              y2={y(tick)}
              stroke="var(--rule)"
              strokeWidth="0.7"
              strokeDasharray="1 3"
            />
            <text
              x={LEFT - 10}
              y={y(tick) + 2.5}
              textAnchor="end"
              className="font-mono"
              fontSize="9"
              fill="var(--ink-3)"
            >
              {tick}
            </text>
          </g>
        ))}

        {/* Baseline */}
        <line
          x1={LEFT}
          y1={H - BOTTOM}
          x2={W - RIGHT}
          y2={H - BOTTOM}
          stroke="var(--rule-strong)"
          strokeWidth="0.8"
        />

        {/* X axis */}
        {years.map((year) => (
          <text
            key={year.label}
            x={x(year.index)}
            y={H - BOTTOM + 18}
            textAnchor={
              year.index === 0
                ? "start"
                : year.index === lastIndex
                  ? "end"
                  : "middle"
            }
            className="font-mono"
            fontSize="9"
            fill="var(--ink-3)"
          >
            {year.label}
          </text>
        ))}

        {/* Legend */}
        <g className="animate-fade" style={{ animationDelay: "0.7s" }}>
          <line
            x1="52"
            y1="68"
            x2="66"
            y2="68"
            stroke="var(--red)"
            strokeWidth="1.2"
          />
          <text
            x="72"
            y="71"
            className="font-mono"
            fontSize="9"
            fill="var(--ink-3)"
          >
            快线
          </text>
          <line
            x1="110"
            y1="68"
            x2="124"
            y2="68"
            stroke="var(--ink)"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
          <text
            x="130"
            y="71"
            className="font-mono"
            fontSize="9"
            fill="var(--ink-3)"
          >
            慢线
          </text>
        </g>

        {/* Slow MA */}
        <polyline
          points={toPoints(slow)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1"
          strokeDasharray="2 2"
          className="animate-fade"
          style={{ animationDelay: "0.55s" }}
        />

        {/* Fast MA */}
        <polyline
          points={toPoints(fast)}
          fill="none"
          stroke="var(--red)"
          strokeWidth="1.1"
          className="animate-fade"
          style={{ animationDelay: "0.45s" }}
        />

        {/* Price */}
        <polyline
          points={toPoints(SERIES)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          className="animate-draw"
        />

        {/* Crossovers */}
        {crossovers.map((crossing) => (
          <rect
            key={crossing.index}
            x={x(crossing.index) - 2.5}
            y={
              y(
                ((fast[crossing.index] as number) +
                  (slow[crossing.index] as number)) /
                  2
              ) - 2.5
            }
            width="5"
            height="5"
            fill="var(--red)"
            className="animate-fade"
            style={{ animationDelay: "1.1s" }}
          />
        ))}

        {/* Annotations */}
        {annotations.map((annotation) => (
          <g
            key={annotation.label}
            className="animate-fade hidden sm:inline"
            style={{ animationDelay: "1.25s" }}
          >
            <polyline
              points={`${annotation.cx},${annotation.cy} ${annotation.elbowX},${annotation.elbowY} ${annotation.labelX},${annotation.labelY + 3}`}
              fill="none"
              stroke="var(--ink-3)"
              strokeWidth="0.7"
            />
            <text
              x={annotation.labelX}
              y={annotation.labelY}
              textAnchor={annotation.anchor as "start" | "end"}
              className="font-mono"
              fontSize="10.5"
              fill="var(--ink-2)"
            >
              {annotation.label}
            </text>
          </g>
        ))}

        {/* Last value */}
        <g className="animate-fade hidden sm:inline" style={{ animationDelay: "1.4s" }}>
          <rect
            x={x(lastIndex) - 2.5}
            y={y(lastValue) - 2.5}
            width="5"
            height="5"
            fill="var(--red)"
          />
          <line
            x1={x(lastIndex)}
            y1={y(lastValue) - 8}
            x2={x(lastIndex)}
            y2="44"
            stroke="var(--red)"
            strokeWidth="0.7"
            strokeDasharray="2 3"
          />
          <text
            x={x(lastIndex)}
            y="40"
            textAnchor="end"
            className="font-mono"
            fontSize="10.5"
            fill="var(--red)"
          >
            {lastValue.toFixed(1)}
          </text>
        </g>
      </svg>
    </div>
  );
}
