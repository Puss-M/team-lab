import { bucketOf, initials } from "@/lib/members/setup";

/**
 * Monogram avatar. Photos are optional and often missing, so the fallback has
 * to look deliberate: a tonal plate with the first character, varying by a
 * stable hash so a list of people does not read as one grey block.
 */
const tones = [
  { bg: "#e7e4d8", fg: "#3a3e35" },
  { bg: "#e8ddd6", fg: "#7a3a2a" },
  { bg: "#dde3dc", fg: "#2c4a3b" },
  { bg: "#e2e0e8", fg: "#3e3a52" },
  { bg: "#eae2d6", fg: "#6b4d24" },
];

export default function Avatar({
  name,
  src,
  size = 32,
  className = "",
}: {
  name: string;
  src?: string;
  size?: number;
  className?: string;
}) {
  const tone = tones[bucketOf(name || "?", tones.length)];
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        className={`shrink-0 rounded-full object-cover ring-1 ring-ink/10 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-display ring-1 ring-ink/5 ${className}`}
      style={{
        width: size,
        height: size,
        background: tone.bg,
        color: tone.fg,
        fontSize: Math.max(11, Math.round(size * 0.42)),
        lineHeight: 1,
      }}
    >
      {initials(name)}
    </span>
  );
}
