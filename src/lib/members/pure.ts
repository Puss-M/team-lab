/**
 * Dependency-free logic shared by the server store, server actions and tests.
 *
 * Nothing here may import `server-only`, Node built-ins or React — the point is
 * that it can run under plain `node --test` with no Next.js runtime.
 */

export const setupSteps = [
  { key: "identity", cn: "基本信息", en: "Identity" },
  { key: "where", cn: "现在在哪", en: "Where" },
  { key: "work", cn: "研究与技能", en: "Work" },
  { key: "offer", cn: "能帮什么", en: "Help" },
  { key: "story", cn: "自我介绍", en: "Story" },
] as const;

export type SetupStepKey = (typeof setupSteps)[number]["key"];

export type SetupProgress = {
  done: number;
  total: number;
  ratio: number;
  missing: SetupStepKey[];
  /** Human label of the first unfinished step, for prompts. */
  nextLabel?: string;
};

type ProfileLike = {
  name?: string;
  cohort?: string;
  city?: string;
  now?: string;
  bio?: string;
  interests?: string[];
  skills?: string[];
  helpWith?: string[];
};

/**
 * How complete a profile is across the five setup steps. Optional extras
 * (timeline, links) deliberately do not count, so nobody is nagged forever.
 */
export function setupProgress(profile: ProfileLike): SetupProgress {
  const checks: [SetupStepKey, boolean][] = [
    ["identity", Boolean(profile.name?.trim() && profile.cohort?.trim())],
    ["where", Boolean(profile.city?.trim() && profile.now?.trim())],
    [
      "work",
      (profile.interests?.length ?? 0) > 0 && (profile.skills?.length ?? 0) > 0,
    ],
    ["offer", (profile.helpWith?.length ?? 0) > 0],
    ["story", Boolean(profile.bio && profile.bio.trim().length >= 40)],
  ];
  const missing = checks.filter(([, ok]) => !ok).map(([key]) => key);
  const done = checks.length - missing.length;
  return {
    done,
    total: checks.length,
    ratio: done / checks.length,
    missing,
    nextLabel: missing.length
      ? setupSteps.find((step) => step.key === missing[0])?.cn
      : undefined,
  };
}

export type InviteLike = {
  revoked?: boolean;
  expiresAt?: string;
  used: number;
  seats: number;
};

export type InviteStatus = "revoked" | "expired" | "full" | "open";

export function inviteStatus(invite: InviteLike, now = Date.now()): InviteStatus {
  if (invite.revoked) return "revoked";
  if (invite.expiresAt && new Date(invite.expiresAt).getTime() < now) {
    return "expired";
  }
  if (invite.used >= invite.seats) return "full";
  return "open";
}

/** Splits a comma / ideographic-comma / enumeration-comma / newline tag input. */
export function parseTags(raw: string | null | undefined, max = 12): string[] {
  return String(raw ?? "")
    .split(/[,，、\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, max)
    .map((item) => item.slice(0, 40));
}

/** Initials for the monogram avatar: first character, or two letters for latin. */
export function initials(name: string): string {
  const clean = (name ?? "").trim();
  if (!clean) return "·";
  if (/^[\u4e00-\u9fa5]/.test(clean)) return clean.slice(0, 1);
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/** Stable 0..n-1 bucket from a string, used to vary avatar rules deterministically. */
export function bucketOf(value: string, buckets: number): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 1_000_003;
  }
  return hash % buckets;
}

export type Whereabouts = "在读" | "深造" | "实习" | "工作" | "间隔年" | "校友";

export const whereabouts: Whereabouts[] = [
  "在读",
  "深造",
  "实习",
  "工作",
  "间隔年",
  "校友",
];

export function isWhereabouts(value: unknown): value is Whereabouts {
  return typeof value === "string" && (whereabouts as string[]).includes(value);
}

export type AskStatus = "open" | "accepted" | "declined" | "closed";

/** Threads are usable when the recipient has accepted and nobody closed them. */
export function askAcceptsReplies(status: AskStatus): boolean {
  return status === "open" || status === "accepted";
}

/**
 * Groups members by country for the public "where we are" aggregate.
 * Country names arrive from a fixed picker, so plain grouping is enough;
 * blank values fall back to a single bucket instead of inventing one per row.
 */
export function groupByCountry<
  T extends { country?: string; city?: string }
>(rows: T[]): { country: string; count: number; cities: string[] }[] {
  const map = new Map<string, { count: number; cities: Set<string> }>();
  for (const row of rows) {
    const country = row.country?.trim() || "未标注";
    const bucket = map.get(country) ?? { count: 0, cities: new Set<string>() };
    bucket.count += 1;
    if (row.city?.trim()) bucket.cities.add(row.city.trim());
    map.set(country, bucket);
  }
  return [...map.entries()]
    .map(([country, value]) => ({
      country,
      count: value.count,
      cities: [...value.cities].sort((a, b) => a.localeCompare(b, "zh-CN")),
    }))
    .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
}

/** Year label for the annual yearbook, in the club's own timezone convention. */
export function yearOf(iso: string, timeZone = "Asia/Shanghai"): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 4);
  }
}
