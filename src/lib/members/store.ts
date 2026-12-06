import "server-only";

/**
 * Storage layer for everything the club owns.
 *
 * Everything the app needs goes through this module so the JSON-file backend
 * below can be swapped for SQLite or Postgres without touching routes. The
 * durability rules (corrupt-file refusal, snapshots, atomic rename) live in
 * ./db; this file owns the schema and the domain rules.
 */

import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { jsonStore, dataPath } from "./db";
import { normaliseCountry } from "./places";
import { parseEventTime } from "./datetime";
import { safeHttpUrl } from "./urls";
import { tokenise, matchesAll } from "./search-tokens";
import { canonicalSchool } from "./schools";

export { safeHttpUrl } from "./urls";
import {
  inviteStatus as inviteStatusPure,
  setupProgress as setupProgressPure,
  yearOf,
  type InviteStatus,
  type SetupProgress,
  type Whereabouts,
} from "./pure";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number
) => Promise<Buffer>;

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

export type Education = {
  school: string;
  degree?: string;
  field?: string;
  from?: string;
  to?: string;
};

/** One stop on the path from the club to wherever someone is now. */
export type TimelineEntry = {
  year: string;
  title: string;
  org?: string;
  note?: string;
};

/** A person's entry in the lab directory. Everything except name is optional. */
export type Profile = {
  name: string;
  /** Cohort / graduation year, e.g. "2021". */
  cohort?: string;
  /** Free-form role or programme, e.g. "MS Financial Engineering". */
  program?: string;
  city?: string;
  country?: string;
  lat?: number;
  lng?: number;
  /** Short self-introduction shown on the member page. */
  bio?: string;
  /** Where they are now (job, school). */
  now?: string;
  /** One of the fixed buckets so the directory can filter instead of guessing. */
  whereabouts?: Whereabouts;
  links?: { label: string; href: string }[];

  /** Research / work areas, free tags used for filtering the directory. */
  interests?: string[];
  /** Concrete things this person can help juniors with. */
  helpWith?: string[];
  /** What this person is currently looking for: collaborators, advice, jobs. */
  lookingFor?: string[];
  /** Tools and languages, e.g. Python, Rust, ClickHouse. */
  skills?: string[];
  education?: Education[];
  /** Path from the club onwards: 2021 读研 → 2023 实习 → 2024 工作. */
  timeline?: TimelineEntry[];
  /** One line shown under the name in the directory. */
  headline?: string;
  /** Filename under DATA_DIR/avatars, not a public URL. */
  avatar?: string;
  /** Set once the member finishes the guided setup. */
  onboardedAt?: string;
  /** Whether this member is happy to be asked for help directly. */
  contact?: "open" | "selective" | "quiet";

  /** Whether the profile appears in the member directory and on the globe. */
  visible: boolean;
};

export type Member = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: "admin" | "member";
  createdAt: string;
  /**
   * Bumped on every password change. The session cookie carries the value it
   * was issued with; a mismatch invalidates the cookie, so changing a password
   * (or an admin reset) logs out every other device immediately instead of
   * leaving them valid for the remaining two weeks.
   */
  sessionVersion?: number;
  profile: Profile;
};

export type Invite = {
  code: string;
  note?: string;
  seats: number;
  used: number;
  expiresAt?: string;
  revoked?: boolean;
  createdAt: string;
  usedBy: string[];
};

/** A post in the member feed. Replies are posts with a parentId. */
export type Post = {
  id: string;
  authorId: string;
  body: string;
  topic?: string;
  parentId?: string;
  createdAt: string;
  editedAt?: string;
  likes: string[];
  deletedAt?: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  authorId: string;
  createdAt: string;
  publishedAt?: string;
  archivedAt?: string;
};

export type Event = {
  id: string;
  title: string;
  body?: string;
  startsAt: string;
  endsAt?: string;
  place?: string;
  link?: string;
  createdBy: string;
  createdAt: string;
  attendees: string[];
  capacity?: number;
  cancelledAt?: string;
};

export type Resource = {
  id: string;
  title: string;
  url: string;
  kind: string;
  note?: string;
  addedBy: string;
  createdAt: string;
  archivedAt?: string;
};

export type Project = {
  id: string;
  title: string;
  summary?: string;
  status: "idea" | "building" | "paused" | "shipped";
  ownerId: string;
  helpers: string[];
  links: { label: string; href: string }[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
};

export type Notice = {
  id: string;
  memberId: string;
  kind: "reply" | "mention" | "event" | "announcement" | "invite" | "ask";
  text: string;
  href: string;
  createdAt: string;
  readAt?: string;
};

/** A direct request for help from one member to another. */
export type AskReply = {
  id: string;
  authorId: string;
  body: string;
  createdAt: string;
};

export type Ask = {
  id: string;
  fromId: string;
  toId: string;
  topic: string;
  message: string;
  /** Copied from the target's profile so the ask survives profile edits. */
  helpWith?: string;
  status: "open" | "accepted" | "declined" | "closed";
  createdAt: string;
  answeredAt?: string;
  replies: AskReply[];
};

/** A long-form write-up: application post-mortem, job hunt, course, paper. */
export type Experience = {
  id: string;
  authorId: string;
  kind: "申请" | "求职" | "课程" | "论文" | "项目" | "其他";
  title: string;
  /** School or company this is about, used to group by destination. */
  school?: string;
  company?: string;
  year: string;
  result?: string;
  body: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** Bumped whenever the author confirms the advice is still current. */
  verifiedAt: string;
  archivedAt?: string;
};

/** An inbound request from the public /join form. */
export type Application = {
  id: string;
  name: string;
  contact: string;
  github?: string;
  direction: string;
  message: string;
  createdAt: string;
  /** Set once an admin issues an invite from this application. */
  invitedCode?: string;
  dismissedAt?: string;
};

export type AuditEntry = {
  id: string;
  at: string;
  actorId?: string;
  action: string;
  target?: string;
  detail?: string;
};

export type Database = {
  members: Member[];
  invites: Invite[];
  posts: Post[];
  announcements: Announcement[];
  events: Event[];
  resources: Resource[];
  projects: Project[];
  notices: Notice[];
  asks: Ask[];
  experiences: Experience[];
  applications: Application[];
  audit: AuditEntry[];
  /** Bumped by every write so clients can detect a stale page. */
  version: number;
};

const arrays = [
  "members",
  "invites",
  "posts",
  "announcements",
  "events",
  "resources",
  "projects",
  "notices",
  "asks",
  "experiences",
  "applications",
  "audit",
] as const;

/** Repairs any older document into the current schema without losing rows. */
function normaliseDatabase(raw: unknown): Database {
  if (!raw || typeof raw !== "object") throw new Error("数据库不是一个对象");
  const source = raw as Record<string, unknown>;
  const db = {} as Database;
  for (const key of arrays) {
    const value = source[key];
    if (value !== undefined && !Array.isArray(value)) {
      throw new Error(`数据库字段 ${key} 不是数组`);
    }
    (db as unknown as Record<string, unknown>)[key] = value ?? [];
  }
  if (!Array.isArray(db.members) || db.members.length === 0) {
    if (source.members !== undefined) throw new Error("数据库没有成员列表");
  }

  // Fill defaults that later code assumes, without rewriting the whole file.
  for (const member of db.members) {
    member.profile ??= { name: member.name, visible: true };
    if (typeof member.profile.visible !== "boolean") member.profile.visible = true;
    member.profile.links ??= [];
    member.profile.interests ??= [];
    member.profile.helpWith ??= [];
    member.profile.lookingFor ??= [];
    member.profile.skills ??= [];
    member.profile.education ??= [];
    // Country codes ("US", "cn") reach the store through imports and older
    // records; normalising on read keeps every aggregate from splitting
    // 美国 into "US" and "美国" as two separate rows.
    if (member.profile.country) {
      member.profile.country =
        normaliseCountry(member.profile.country) ?? member.profile.country;
    }
  }
  db.version = typeof source.version === "number" ? source.version : 0;
  return db;
}

export const store = jsonStore<Database>({
  name: "members.json",
  empty: () => ({
    members: [],
    invites: [],
    posts: [],
    announcements: [],
    events: [],
    resources: [],
    projects: [],
    notices: [],
    asks: [],
    experiences: [],
    applications: [],
    audit: [],
    version: 0,
  }),
  normalise: normaliseDatabase,
});

const readDb = () => store.read();

type Outcome<R> = { data: Database; result: R } | { error: string };

function mutate<R>(
  fn: (db: Database) => Outcome<R>,
  options: { lowRisk?: boolean } = {}
): Promise<R> {
  return store.mutate((db) => {
    const outcome = fn(db);
    if ("error" in outcome) return outcome;
    // Every write bumps the version exactly once, here, so callers cannot
    // forget to invalidate cached reads.
    outcome.data.version = (outcome.data.version ?? 0) + 1;
    return outcome;
  }, options);
}

/* ------------------------------------------------------------------ */
/* Passwords                                                           */
/* ------------------------------------------------------------------ */

const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, KEYLEN);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string
): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const derived = await scrypt(password, Buffer.from(saltHex, "hex"), KEYLEN);
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

/* ------------------------------------------------------------------ */
/* Audit                                                               */
/* ------------------------------------------------------------------ */

const MAX_AUDIT = 2_000;

function audit(
  db: Database,
  entry: Omit<AuditEntry, "id" | "at">
): void {
  db.audit.push({
    ...entry,
    id: randomBytes(6).toString("hex"),
    at: new Date().toISOString(),
  });
  if (db.audit.length > MAX_AUDIT) {
    db.audit.splice(0, db.audit.length - MAX_AUDIT);
  }
}

export async function recordAudit(entry: Omit<AuditEntry, "id" | "at">) {
  await mutate<null>((db) => {
    audit(db, entry);
    return { data: db, result: null };
  });
}

export async function listAudit(limit = 100): Promise<AuditEntry[]> {
  const db = await readDb();
  return [...db.audit].reverse().slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

const normalise = (email: string) => email.trim().toLowerCase();

export async function countMembers(): Promise<number> {
  const db = await readDb();
  return db.members.length;
}

export async function findMemberByEmail(
  email: string
): Promise<Member | undefined> {
  const db = await readDb();
  return db.members.find((member) => member.email === normalise(email));
}

export async function findMemberById(id: string): Promise<Member | undefined> {
  const db = await readDb();
  return db.members.find((member) => member.id === id);
}

export async function listMembers(): Promise<Member[]> {
  const db = await readDb();
  return [...db.members].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * Cache-busting avatar URL.
 *
 * The avatar route sets a short cache TTL, so with a bare `/internal/avatars/<id>`
 * a member who just uploaded a new photo kept seeing the old one. The filename
 * is already unique per upload, so it makes a perfect version token.
 */
export function avatarUrl(member: Member): string | undefined {
  if (!member.profile.avatar) return undefined;
  return `/internal/avatars/${member.id}?v=${encodeURIComponent(member.profile.avatar)}`;
}

export function publicProfile(member: Member) {
  const p = member.profile;
  return {
    id: member.id,
    name: p.name || member.name,
    headline: p.headline,
    cohort: p.cohort,
    program: p.program,
    city: p.city,
    country: p.country,
    lat: p.lat,
    lng: p.lng,
    bio: p.bio,
    now: p.now,
    whereabouts: p.whereabouts,
    links: p.links ?? [],
    interests: p.interests ?? [],
    helpWith: p.helpWith ?? [],
    lookingFor: p.lookingFor ?? [],
    skills: p.skills ?? [],
    education: p.education ?? [],
    timeline: (p.timeline ?? []).slice().sort((a, b) => a.year.localeCompare(b.year)),
    avatar: avatarUrl(member),
    contact: p.contact ?? "open",
    onboarded: !!p.onboardedAt,
    role: member.role,
    createdAt: member.createdAt,
  };
}

export type PublicProfile = ReturnType<typeof publicProfile>;

export function setupProgress(profile: Profile): SetupProgress {
  return setupProgressPure(profile);
}

export type SignUpInput = {
  email: string;
  password: string;
  name: string;
  inviteCode?: string;
  allowBootstrap?: boolean;
};

export async function createMember(input: SignUpInput): Promise<Member> {
  const email = normalise(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("邮箱格式不正确");
  }
  if (input.password.length < 8) {
    throw new Error("密码至少 8 位");
  }
  const name = input.name.trim();
  if (!name) {
    throw new Error("请填写姓名");
  }

  const passwordHash = await hashPassword(input.password);
  const code = input.inviteCode?.trim().toUpperCase();

  return mutate<Member>((db) => {
    if (db.members.some((member) => member.email === email)) {
      return { error: "这个邮箱已经注册过了" };
    }

    const isBootstrap = db.members.length === 0 && !!input.allowBootstrap;

    if (!isBootstrap) {
      if (!code) return { error: "需要邀请码" };
      const invite = db.invites.find((item) => item.code === code);
      if (!invite) return { error: "邀请码不存在" };
      const status = inviteStatusPure(invite);
      if (status === "revoked") return { error: "邀请码已撤销" };
      if (status === "expired") return { error: "邀请码已过期" };
      if (status === "full") return { error: "邀请码名额已用完" };

      invite.used += 1;
      invite.usedBy.push(email);
    }

    const member: Member = {
      id: randomBytes(8).toString("hex"),
      email,
      name,
      passwordHash,
      role: db.members.length === 0 ? "admin" : "member",
      createdAt: new Date().toISOString(),
      profile: {
        name,
        visible: true,
        contact: "open",
        links: [],
        interests: [],
        helpWith: [],
        lookingFor: [],
        skills: [],
        education: [],
        timeline: [],
      },
    };

    db.members.push(member);
    audit(db, {
      actorId: member.id,
      action: isBootstrap ? "member.bootstrap" : "member.signup",
      target: member.id,
      detail: email,
    });
    return { data: db, result: member };
  });
}

/**
 * A patch where the two coordinate fields may be explicitly cleared.
 *
 * `undefined` means "not provided, leave as is"; `null` means "remove". Without
 * the distinction a member who had ever picked a city could never take
 * themselves off the map.
 */
export type ProfilePatch = Omit<Partial<Profile>, "lat" | "lng"> & {
  lat?: number | null;
  lng?: number | null;
};

export async function updateProfile(
  memberId: string,
  patch: ProfilePatch
): Promise<Member> {
  return mutate<Member>((db) => {
    const member = db.members.find((item) => item.id === memberId);
    if (!member) return { error: "成员不存在" };

    const clean: Partial<Profile> = {};
    const str = (value: unknown, max: number) =>
      typeof value === "string" ? value.trim().slice(0, max) : undefined;
    const tags = (value: unknown, max = 12) =>
      Array.isArray(value)
        ? value
            .map((item) => String(item).trim())
            .filter(Boolean)
            .slice(0, max)
            .map((item) => item.slice(0, 40))
        : undefined;

    if (typeof patch.name === "string") clean.name = patch.name.trim().slice(0, 60);
    for (const [key, max] of [
      ["cohort", 20],
      ["program", 80],
      ["city", 60],
      ["country", 60],
      ["now", 120],
      ["headline", 80],
    ] as const) {
      const value = str(patch[key], max);
      if (value !== undefined) clean[key] = value;
    }
    if (typeof patch.bio === "string") clean.bio = patch.bio.trim().slice(0, 1200);
    if (typeof patch.visible === "boolean") clean.visible = patch.visible;
    if (typeof patch.onboardedAt === "string") {
      clean.onboardedAt = patch.onboardedAt.slice(0, 40);
    }
    if (
      patch.contact === "open" ||
      patch.contact === "selective" ||
      patch.contact === "quiet"
    ) {
      clean.contact = patch.contact;
    }
    if (
      patch.whereabouts === "在读" ||
      patch.whereabouts === "深造" ||
      patch.whereabouts === "实习" ||
      patch.whereabouts === "工作" ||
      patch.whereabouts === "间隔年" ||
      patch.whereabouts === "校友"
    ) {
      clean.whereabouts = patch.whereabouts;
    }

    for (const key of ["interests", "helpWith", "lookingFor", "skills"] as const) {
      const value = tags(patch[key]);
      if (value !== undefined) clean[key] = value;
    }

    if (Array.isArray(patch.education)) {
      clean.education = patch.education
        .filter((item) => item && typeof item.school === "string" && item.school.trim())
        .slice(0, 4)
        .map((item) => ({
          school: item.school.trim().slice(0, 80),
          degree: item.degree?.trim().slice(0, 40) || undefined,
          field: item.field?.trim().slice(0, 60) || undefined,
          from: item.from?.trim().slice(0, 10) || undefined,
          to: item.to?.trim().slice(0, 10) || undefined,
        }));
    }

    if (Array.isArray(patch.timeline)) {
      clean.timeline = patch.timeline
        .filter(
          (entry) =>
            entry &&
            typeof entry.year === "string" &&
            entry.year.trim() &&
            typeof entry.title === "string" &&
            entry.title.trim()
        )
        .slice(0, 8)
        .map((entry) => ({
          year: entry.year.trim().slice(0, 10),
          title: entry.title.trim().slice(0, 60),
          org: entry.org?.trim().slice(0, 80) || undefined,
          note: entry.note?.trim().slice(0, 160) || undefined,
        }))
        .sort((a, b) => a.year.localeCompare(b.year));
    }

    // Coordinates must be clearable: choosing "don't show on the map" has to be
    // able to remove a point that was set before. `undefined` means "leave as
    // is", `null` means "clear", a number means "set".
    if (patch.lat === null) clean.lat = undefined;
    else if (typeof patch.lat === "number" && Number.isFinite(patch.lat)) {
      clean.lat = Math.max(-85, Math.min(85, patch.lat));
    }
    if (patch.lng === null) clean.lng = undefined;
    else if (typeof patch.lng === "number" && Number.isFinite(patch.lng)) {
      clean.lng = Math.max(-180, Math.min(180, patch.lng));
    }
    if (Array.isArray(patch.links)) {
      clean.links = patch.links
        .filter((link) => link && typeof link.href === "string")
        .slice(0, 4)
        .map((link) => ({
          label: String(link.label || "").trim().slice(0, 24),
          href: String(link.href).trim().slice(0, 200),
        }));
    }

    member.profile = { ...member.profile, ...clean };
    if (clean.name) member.name = clean.name;
    return { data: db, result: member };
  });
}

/** Self-service password change. Requires the current password. */
export async function changePassword(
  memberId: string,
  current: string,
  next: string
): Promise<void> {
  if (next.length < 8) throw new Error("新密码至少 8 位");
  const member = await findMemberById(memberId);
  if (!member) throw new Error("成员不存在");
  if (!(await verifyPassword(current, member.passwordHash))) {
    throw new Error("当前密码不正确");
  }
  const passwordHash = await hashPassword(next);
  await mutate<null>((db) => {
    const row = db.members.find((item) => item.id === memberId);
    if (!row) return { error: "成员不存在" };
    row.passwordHash = passwordHash;
    row.sessionVersion = (row.sessionVersion ?? 0) + 1;
    audit(db, { actorId: memberId, action: "member.password", target: memberId });
    return { data: db, result: null };
  });
}

/**
 * Admin-issued reset. There is no email service, so this returns a one-time
 * temporary password that the admin hands over in person.
 */
export async function adminResetPassword(
  memberId: string,
  actorId: string
): Promise<string> {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghijkmnpqrstuvwxyz";
  const bytes = randomBytes(12);
  let temporary = "";
  for (let i = 0; i < 12; i += 1) {
    temporary += alphabet[bytes[i] % alphabet.length];
  }
  const passwordHash = await hashPassword(temporary);
  await mutate<null>((db) => {
    const actor = db.members.find((item) => item.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以重置密码" };
    const row = db.members.find((item) => item.id === memberId);
    if (!row) return { error: "成员不存在" };
    row.passwordHash = passwordHash;
    row.sessionVersion = (row.sessionVersion ?? 0) + 1;
    audit(db, {
      actorId,
      action: "member.password.reset",
      target: memberId,
      detail: row.email,
    });
    return { data: db, result: null };
  });
  return temporary;
}

export async function setRole(
  memberId: string,
  role: "admin" | "member",
  actorId?: string
): Promise<void> {
  await mutate<null>((db) => {
    const member = db.members.find((item) => item.id === memberId);
    if (!member) return { error: "成员不存在" };
    member.role = role;
    audit(db, {
      actorId: actorId ?? memberId,
      action: "member.role",
      target: memberId,
      detail: role,
    });
    return { data: db, result: null };
  });
}

/** Permanently removes an account. Owned content is kept, attributed to 已离开. */
export async function removeMember(memberId: string, actorId: string) {
  const avatarFile = await mutate<string | null>((db) => {
    const actor = db.members.find((item) => item.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以删除成员" };
    if (actorId === memberId) return { error: "不能删除自己" };
    const index = db.members.findIndex((item) => item.id === memberId);
    if (index < 0) return { error: "成员不存在" };
    const [gone] = db.members.splice(index, 1);

    // Remove the account from every relation it appears in. Leaving the ids
    // behind produced "已离开的成员" everywhere and kept counting a deleted
    // person in attendee and helper totals.
    db.asks = db.asks.filter((ask) => ask.fromId !== memberId && ask.toId !== memberId);
    db.notices = db.notices.filter((notice) => notice.memberId !== memberId);
    for (const post of db.posts) {
      post.likes = post.likes.filter((id) => id !== memberId);
    }
    for (const event of db.events) {
      event.attendees = event.attendees.filter((id) => id !== memberId);
    }
    for (const project of db.projects) {
      project.helpers = project.helpers.filter((id) => id !== memberId);
    }

    audit(db, {
      actorId,
      action: "member.remove",
      target: memberId,
      detail: gone?.email,
    });
    return { data: db, result: gone?.profile.avatar ?? null };
  });

  // The avatar is a file on disk, not a row, so it is removed after the JSON
  // write succeeds; a failure here must not undo the account deletion.
  if (avatarFile) {
    await fs.rm(path.join(AVATAR_DIR, avatarFile), { force: true }).catch(() => {});
  }
}

/* ------------------------------------------------------------------ */
/* Avatars                                                             */
/* ------------------------------------------------------------------ */

const AVATAR_DIR = path.join(dataPath("."), "avatars");
const AVATAR_MAX_BYTES = 400 * 1024;
const AVATAR_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function saveAvatar(
  memberId: string,
  file: File
): Promise<string> {
  const ext = AVATAR_TYPES[file.type];
  if (!ext) throw new Error("只支持 JPG、PNG、WebP");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > AVATAR_MAX_BYTES) {
    throw new Error("图片不能超过 400KB（会先在浏览器里压缩）");
  }
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  const name = `${memberId}-${Date.now().toString(36)}.${ext}`;
  await fs.writeFile(path.join(AVATAR_DIR, name), bytes);

  const previous = await mutate<string | undefined>((db) => {
    const member = db.members.find((item) => item.id === memberId);
    if (!member) return { error: "成员不存在" };
    const old = member.profile.avatar;
    member.profile.avatar = name;
    return { data: db, result: old };
  });
  if (previous) {
    await fs.rm(path.join(AVATAR_DIR, previous), { force: true }).catch(() => {});
  }
  return name;
}

export async function readAvatar(
  memberId: string
): Promise<{ bytes: Buffer; type: string; name: string } | null> {
  const member = await findMemberById(memberId);
  const name = member?.profile.avatar;
  if (!name) return null;
  const ext = name.split(".").pop() ?? "";
  const type =
    Object.entries(AVATAR_TYPES).find(([, value]) => value === ext)?.[0] ??
    "application/octet-stream";
  try {
    const bytes = await fs.readFile(path.join(AVATAR_DIR, name));
    // The filename doubles as the cache version token.
    return { bytes, type, name };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Feed                                                                */
/* ------------------------------------------------------------------ */

const MAX_POST = 2000;

export { topics, isTopic } from "./topics";
export type { TopicSlug } from "./topics";

export type FeedItem = {
  id: string;
  author: {
    id: string;
    name: string;
    city?: string;
    role: Member["role"];
    avatar?: string;
  };
  body: string;
  topic?: string;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  replies: FeedItem[];
  mine: boolean;
};

export async function createPost(input: {
  authorId: string;
  body: string;
  topic?: string;
  parentId?: string;
}): Promise<Post> {
  const body = input.body.trim();
  if (!body) throw new Error("写点什么再发");
  if (body.length > MAX_POST) throw new Error("内容太长了");

  return mutate<Post>((db) => {
    const author = db.members.find((member) => member.id === input.authorId);
    if (!author) return { error: "成员不存在" };

    if (input.parentId) {
      const parent = db.posts.find((post) => post.id === input.parentId);
      if (!parent || parent.deletedAt) return { error: "原帖不存在" };
      if (parent.parentId) {
        const root = db.posts.find((post) => post.id === parent.parentId);
        if (!root || root.deletedAt) return { error: "原帖不存在" };
      }
    }

    const post: Post = {
      id: randomBytes(8).toString("hex"),
      authorId: input.authorId,
      body,
      topic: input.parentId ? undefined : input.topic,
      parentId: input.parentId,
      createdAt: new Date().toISOString(),
      likes: [],
    };
    db.posts.push(post);

    if (input.parentId) {
      const parent = db.posts.find((item) => item.id === input.parentId);
      const root = parent?.parentId
        ? db.posts.find((item) => item.id === parent.parentId)
        : parent;
      const recipientId = root?.authorId;
      if (recipientId && recipientId !== input.authorId) {
        const who =
          db.members.find((m) => m.id === input.authorId)?.profile.name ?? "有人";
        pushNotice(db, {
          memberId: recipientId,
          kind: "reply",
          text: who + " 在「" + truncate(root?.body, 18) + "」下回复了你",
          href: "/internal/feed#" + input.parentId,
        });
      }
    }
    return { data: db, result: post };
  });
}

/** Shrinks to a daily cap so one person cannot fill the inbox of 200 others. */
const POST_DAILY_LIMIT = 40;

export async function postsToday(memberId: string): Promise<number> {
  const db = await readDb();
  const since = Date.now() - 86_400_000;
  return db.posts.filter(
    (post) =>
      post.authorId === memberId && new Date(post.createdAt).getTime() > since
  ).length;
}

export const dailyPostLimit = POST_DAILY_LIMIT;

export async function toggleLike(
  postId: string,
  memberId: string
): Promise<number> {
  return mutate<number>((db) => {
    const post = db.posts.find((item) => item.id === postId);
    if (!post || post.deletedAt) return { error: "帖子不存在" };
    const index = post.likes.indexOf(memberId);
    if (index >= 0) post.likes.splice(index, 1);
    else post.likes.push(memberId);
    return { data: db, result: post.likes.length };
  }, { lowRisk: true });
}

export async function deletePost(postId: string, actorId: string): Promise<void> {
  await mutate<null>((db) => {
    const post = db.posts.find((item) => item.id === postId);
    if (!post) return { error: "帖子不存在" };
    const actor = db.members.find((member) => member.id === actorId);
    if (!actor) return { error: "成员不存在" };
    if (post.authorId !== actorId && actor.role !== "admin") {
      return { error: "只能删自己的帖子" };
    }
    post.deletedAt = new Date().toISOString();
    post.body = "";
    audit(db, { actorId, action: "post.delete", target: postId });
    return { data: db, result: null };
  });
}

export async function getFeed(
  viewerId: string,
  limit = 40,
  topic?: string
): Promise<FeedItem[]> {
  const db = await readDb();
  const alive = db.posts.filter((post) => !post.deletedAt);
  const byId = new Map(db.members.map((member) => [member.id, member] as const));

  const shape = (post: Post, replies: FeedItem[]): FeedItem => {
    const author = byId.get(post.authorId);
    return {
      id: post.id,
      author: {
        id: post.authorId,
        name: author?.profile.name || author?.name || "已离开的成员",
        city: author?.profile.city,
        role: author?.role ?? "member",
        avatar: author?.profile.avatar
          ? `/internal/avatars/${post.authorId}?v=${encodeURIComponent(author?.profile.avatar ?? "")}`
          : undefined,
      },
      body: post.body,
      topic: post.topic,
      createdAt: post.createdAt,
      likes: post.likes.length,
      likedByMe: post.likes.includes(viewerId),
      replies,
      mine: post.authorId === viewerId,
    };
  };

  const repliesByParent = new Map<string, Post[]>();
  for (const post of alive) {
    if (!post.parentId) continue;
    const bucket = repliesByParent.get(post.parentId);
    if (bucket) bucket.push(post);
    else repliesByParent.set(post.parentId, [post]);
  }

  return alive
    .filter((post) => !post.parentId)
    .filter((post) => (topic ? post.topic === topic : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
    .map((post) =>
      shape(
        post,
        (repliesByParent.get(post.id) ?? [])
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((reply) => shape(reply, []))
      )
    );
}

export async function feedStats(): Promise<{
  posts: number;
  replies: number;
  lastAt?: string;
  authorsThisMonth: number;
}> {
  const db = await readDb();
  const alive = db.posts.filter((post) => !post.deletedAt);
  const roots = alive.filter((post) => !post.parentId);
  const latest = alive.reduce<string | undefined>(
    (acc, post) => (!acc || post.createdAt > acc ? post.createdAt : acc),
    undefined
  );
  const monthAgo = Date.now() - 30 * 86_400_000;
  const authors = new Set(
    alive
      .filter((post) => new Date(post.createdAt).getTime() > monthAgo)
      .map((post) => post.authorId)
  );
  return {
    posts: roots.length,
    replies: alive.length - roots.length,
    lastAt: latest,
    authorsThisMonth: authors.size,
  };
}

/* ------------------------------------------------------------------ */
/* Invites                                                             */
/* ------------------------------------------------------------------ */

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function inviteCode(): string {
  const bytes = randomBytes(10);
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
    if (i === 4) out += "-";
  }
  return `SWIFT-${out}`;
}

/* ------------------------------------------------------------------ */
/* Applications (public /join form)                                    */
/* ------------------------------------------------------------------ */

/**
 * Inbound "I'd like to join" messages.
 *
 * The public form used to open a `mailto:` link, which silently does nothing in
 * many mobile WeChat/in-app browsers — the most likely visitors. Saving the
 * message here means it always reaches an admin, and the admin can answer with
 * an invite code in one step.
 */
export async function createApplication(input: {
  name: string;
  contact: string;
  github?: string;
  direction: string;
  message: string;
}): Promise<Application> {
  const name = input.name.trim().slice(0, 60);
  const contact = input.contact.trim().slice(0, 120);
  const message = input.message.trim().slice(0, 2000);
  if (!name) throw new Error("请填写称呼");
  if (!contact) throw new Error("请留下邮箱或微信");
  if (message.length < 10) throw new Error("多写几句，让我们知道你是谁");

  return mutate<Application>((db) => {
    // The same person submitting twice by accident should not create two rows.
    const duplicate = db.applications.find(
      (item) =>
        !item.dismissedAt &&
        item.contact.toLowerCase() === contact.toLowerCase() &&
        Date.now() - new Date(item.createdAt).getTime() < 86_400_000
    );
    if (duplicate) return { data: db, result: duplicate };

    const application: Application = {
      id: randomBytes(8).toString("hex"),
      name,
      contact,
      github: input.github?.trim().slice(0, 120) || undefined,
      direction: input.direction.trim().slice(0, 40) || "先说声你好",
      message,
      createdAt: new Date().toISOString(),
    };
    db.applications.push(application);

    for (const member of db.members) {
      if (member.role !== "admin") continue;
      pushNotice(db, {
        memberId: member.id,
        kind: "invite",
        text: `新的加入申请：${name}`,
        href: "/internal/applications",
      });
    }
    return { data: db, result: application };
  });
}

export async function listApplications(): Promise<Application[]> {
  const db = await readDb();
  return [...db.applications]
    .filter((item) => !item.dismissedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function dismissApplication(id: string, actorId: string) {
  await mutate<null>((db) => {
    const actor = db.members.find((m) => m.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以处理" };
    const item = db.applications.find((a) => a.id === id);
    if (!item) return { error: "申请不存在" };
    item.dismissedAt = new Date().toISOString();
    audit(db, { actorId, action: "application.dismiss", target: id });
    return { data: db, result: null };
  });
}

export async function listInvites(): Promise<Invite[]> {
  const db = await readDb();
  return [...db.invites].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function findInvite(code: string): Promise<Invite | undefined> {
  const db = await readDb();
  return db.invites.find((invite) => invite.code === code.trim().toUpperCase());
}

export function inviteStatus(invite: Invite): InviteStatus {
  return inviteStatusPure(invite);
}

export async function createInvite(input: {
  note?: string;
  seats: number;
  days?: number;
  actorId?: string;
  /** Issued from an application; marks it handled and records the code. */
  applicationId?: string;
}): Promise<Invite> {
  const seats = Math.max(1, Math.min(200, Math.floor(input.seats) || 1));
  const days = input.days ? Math.max(1, Math.min(365, Math.floor(input.days))) : undefined;

  return mutate<Invite>((db) => {
    let code = inviteCode();
    while (db.invites.some((invite) => invite.code === code)) {
      code = inviteCode();
    }
    const invite: Invite = {
      code,
      note: input.note?.trim().slice(0, 60) || undefined,
      seats,
      used: 0,
      expiresAt: days
        ? new Date(Date.now() + days * 86_400_000).toISOString()
        : undefined,
      createdAt: new Date().toISOString(),
      usedBy: [],
    };
    db.invites.push(invite);

    if (input.applicationId) {
      const application = db.applications.find(
        (item) => item.id === input.applicationId
      );
      if (application) {
        application.invitedCode = code;
        application.dismissedAt = application.dismissedAt ?? new Date().toISOString();
      }
    }

    audit(db, {
      actorId: input.actorId,
      action: "invite.create",
      target: code,
      detail: `${seats} 个名额${input.applicationId ? "（来自申请）" : ""}`,
    });
    return { data: db, result: invite };
  });
}

export async function revokeInvite(code: string, actorId?: string): Promise<void> {
  await mutate<null>((db) => {
    const invite = db.invites.find((item) => item.code === code);
    if (!invite) return { error: "邀请码不存在" };
    invite.revoked = true;
    audit(db, { actorId, action: "invite.revoke", target: code });
    return { data: db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Notices                                                             */
/* ------------------------------------------------------------------ */

const MAX_NOTICES = 300;

function truncate(value: string | undefined, length: number): string {
  if (!value) return "";
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > length ? clean.slice(0, length) + "…" : clean;
}

function pushNotice(db: Database, notice: Omit<Notice, "id" | "createdAt">) {
  db.notices.push({
    ...notice,
    id: randomBytes(6).toString("hex"),
    createdAt: new Date().toISOString(),
  });
  if (db.notices.length > MAX_NOTICES * 4) {
    db.notices.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    db.notices.splice(0, db.notices.length - MAX_NOTICES * 4);
  }
}

export async function unreadCount(memberId: string): Promise<number> {
  const db = await readDb();
  return db.notices.filter((n) => n.memberId === memberId && !n.readAt).length;
}

export async function listNotices(memberId: string): Promise<Notice[]> {
  const db = await readDb();
  return db.notices
    .filter((n) => n.memberId === memberId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60);
}

export async function markNoticesRead(memberId: string): Promise<void> {
  await mutate<null>((db) => {
    const now = new Date().toISOString();
    for (const notice of db.notices) {
      if (notice.memberId === memberId && !notice.readAt) notice.readAt = now;
    }
    return { data: db, result: null };
  }, { lowRisk: true });
}

/* ------------------------------------------------------------------ */
/* Public aggregates                                                   */
/* ------------------------------------------------------------------ */

/**
 * Where members are, for the public homepage.
 *
 * Only counts and city names leave this function — no ids, no names — so it is
 * safe to cache and serve to anonymous visitors.
 *
 * Cached for 10 minutes: this is a "how far does the club reach" statistic, and
 * a member who fills in their city does not need it to appear in the same
 * second. The homepage otherwise re-reads the database and re-groups on every
 * single request.
 */
async function computePublicPlaces() {
  const db = await readDb();
  const visible = db.members.filter(
    (member) =>
      member.profile.visible &&
      typeof member.profile.lat === "number" &&
      Boolean(member.profile.city)
  );
  return {
    total: visible.length,
    alumni: db.members.filter((m) => m.profile.whereabouts === "校友").length,
    rows: groupByCountryForPublic(
      visible.map((member) => ({
        country: member.profile.country,
        city: member.profile.city,
      }))
    ),
  };
}

/** Cheap local grouping; kept here so the public cache needs no client import. */
function groupByCountryForPublic(
  rows: { country?: string; city?: string }[]
): { country: string; count: number; cities: string[] }[] {
  const map = new Map<string, { count: number; cities: Set<string> }>();
  for (const row of rows) {
    const country = row.country?.trim() || "未标注";
    const bucket = map.get(country) ?? { count: 0, cities: new Set<string>() };
    bucket.count += 1;
    if (row.city?.trim()) bucket.cities.add(row.city.trim());
    map.set(country, bucket);
  }
  return [...map.entries()]
    .map(([country, v]) => ({
      country,
      count: v.count,
      cities: [...v.cities].sort((a, b) => a.localeCompare(b, "zh-CN")),
    }))
    .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
}

export const publicPlaces = unstable_cache(computePublicPlaces, ["public-places"], {
  revalidate: 600,
});

/* ------------------------------------------------------------------ */
/* Announcements                                                       */
/* ------------------------------------------------------------------ */

export type AnnouncementView = Announcement & { author: string };

export async function listAnnouncements(): Promise<AnnouncementView[]> {
  const db = await readDb();
  const byId = new Map(db.members.map((m) => [m.id, m] as const));
  return db.announcements
    .filter((item) => !item.archivedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => ({
      ...item,
      author: byId.get(item.authorId)?.profile.name ?? "管理员",
    }));
}

export async function createAnnouncement(input: {
  authorId: string;
  title: string;
  body: string;
}): Promise<Announcement> {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) throw new Error("请填写标题");
  if (!body) throw new Error("请填写内容");

  return mutate<Announcement>((db) => {
    const author = db.members.find((m) => m.id === input.authorId);
    if (!author || author.role !== "admin") {
      return { error: "只有管理员可以发布公告" };
    }

    const item: Announcement = {
      id: randomBytes(8).toString("hex"),
      title: title.slice(0, 120),
      body: body.slice(0, 4000),
      authorId: input.authorId,
      createdAt: new Date().toISOString(),
      publishedAt: new Date().toISOString(),
    };
    db.announcements.push(item);

    for (const member of db.members) {
      if (member.id === input.authorId) continue;
      pushNotice(db, {
        memberId: member.id,
        kind: "announcement",
        text: "新公告：" + item.title,
        href: "/internal/announcements#" + item.id,
      });
    }
    return { data: db, result: item };
  });
}

export async function archiveAnnouncement(id: string, actorId: string) {
  await mutate<null>((db) => {
    const actor = db.members.find((m) => m.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以操作" };
    const item = db.announcements.find((a) => a.id === id);
    if (!item) return { error: "公告不存在" };
    item.archivedAt = new Date().toISOString();
    audit(db, { actorId, action: "announcement.archive", target: id });
    return { data: db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export type EventView = Event & {
  host: string;
  attending: boolean;
  attendeeNames: string[];
  attendeeIds: string[];
  past: boolean;
};

export async function listEvents(viewerId: string): Promise<EventView[]> {
  const db = await readDb();
  const byId = new Map(db.members.map((m) => [m.id, m] as const));
  const now = Date.now();

  return db.events
    .filter((event) => !event.cancelledAt)
    .map((event) => ({
      ...event,
      host: byId.get(event.createdBy)?.profile.name ?? "成员",
      attending: event.attendees.includes(viewerId),
      attendeeIds: [...event.attendees],
      attendeeNames: event.attendees
        .map((id) => byId.get(id)?.profile.name)
        .filter((name): name is string => !!name),
      past: new Date(event.startsAt).getTime() < now,
    }))
    .sort((a, b) => {
      if (a.past !== b.past) return a.past ? 1 : -1;
      return a.past
        ? b.startsAt.localeCompare(a.startsAt)
        : a.startsAt.localeCompare(b.startsAt);
    });
}

/** The next event, for the dashboard. Pass the viewer so `attending` is right. */
export async function nextEvent(
  viewerId = ""
): Promise<EventView | undefined> {
  const rows = await listEvents(viewerId);
  return rows.find((event) => !event.past);
}

export async function createEvent(input: {
  authorId: string;
  title: string;
  body?: string;
  startsAt: string;
  endsAt?: string;
  place?: string;
  link?: string;
  capacity?: number;
}): Promise<Event> {
  const title = input.title.trim();
  if (!title) throw new Error("请填写活动名称");
  // A bare datetime-local value has no zone; parse it as the club's wall clock
  // so a UTC server does not shift every event by eight hours.
  const startsAt = parseEventTime(input.startsAt);
  if (!startsAt) throw new Error("开始时间格式不对");
  const endsAt = input.endsAt ? parseEventTime(input.endsAt) : null;
  if (input.endsAt && !endsAt) throw new Error("结束时间格式不对");

  return mutate<Event>((db) => {
    const author = db.members.find((m) => m.id === input.authorId);
    if (!author) return { error: "成员不存在" };

    const event: Event = {
      id: randomBytes(8).toString("hex"),
      title: title.slice(0, 120),
      body: input.body?.trim().slice(0, 2000) || undefined,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt ? endsAt.toISOString() : undefined,
      place: input.place?.trim().slice(0, 80) || undefined,
      // Rendered directly as an href, so only http(s) may through: a
      // `javascript:` link in an event would be stored XSS.
      link: safeHttpUrl(input.link),
      capacity:
        input.capacity && input.capacity > 0
          ? Math.min(500, Math.floor(input.capacity))
          : undefined,
      createdBy: input.authorId,
      createdAt: new Date().toISOString(),
      attendees: [input.authorId],
    };
    db.events.push(event);

    for (const member of db.members) {
      if (member.id === input.authorId) continue;
      pushNotice(db, {
        memberId: member.id,
        kind: "event",
        text: "新活动：" + event.title,
        href: "/internal/events#" + event.id,
      });
    }
    return { data: db, result: event };
  });
}

export async function toggleAttendance(
  eventId: string,
  memberId: string
): Promise<boolean> {
  return mutate<boolean>((db) => {
    const event = db.events.find((item) => item.id === eventId);
    if (!event || event.cancelledAt) return { error: "活动不存在" };
    const index = event.attendees.indexOf(memberId);
    if (index >= 0) {
      event.attendees.splice(index, 1);
      return { data: db, result: false };
    }
    if (event.capacity && event.attendees.length >= event.capacity) {
      return { error: "名额已满" };
    }
    event.attendees.push(memberId);
    return { data: db, result: true };
  });
}

export async function cancelEvent(id: string, actorId: string) {
  await mutate<null>((db) => {
    const actor = db.members.find((m) => m.id === actorId);
    const event = db.events.find((item) => item.id === id);
    if (!event) return { error: "活动不存在" };
    if (event.createdBy !== actorId && actor?.role !== "admin") {
      return { error: "只有发起人或管理员可以取消" };
    }
    event.cancelledAt = new Date().toISOString();
    audit(db, { actorId, action: "event.cancel", target: id });
    return { data: db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Resources                                                           */
/* ------------------------------------------------------------------ */

export const resourceKinds = [
  { slug: "server", cn: "服务器" },
  { slug: "repo", cn: "代码仓库" },
  { slug: "drive", cn: "网盘" },
  { slug: "data", cn: "数据集" },
  { slug: "doc", cn: "文档" },
  { slug: "tool", cn: "工具" },
  { slug: "course", cn: "课程" },
  { slug: "other", cn: "其他" },
] as const;

export type ResourceKind = (typeof resourceKinds)[number]["slug"];

export function isResourceKind(value: string): value is ResourceKind {
  return resourceKinds.some((kind) => kind.slug === value);
}

export function resourceKindLabel(slug: string): string {
  return resourceKinds.find((kind) => kind.slug === slug)?.cn ?? slug;
}

export async function listResources(): Promise<Resource[]> {
  const db = await readDb();
  return db.resources
    .filter((item) => !item.archivedAt)
    .sort(
      (a, b) =>
        a.kind.localeCompare(b.kind) || b.createdAt.localeCompare(a.createdAt)
    );
}

export async function createResource(input: {
  addedBy: string;
  title: string;
  url: string;
  kind: string;
  note?: string;
}): Promise<Resource> {
  const title = input.title.trim();
  if (!title) throw new Error("请填写名称");

  const raw = input.url.trim();
  const candidate = raw.startsWith("http://") || raw.startsWith("https://")
    ? raw
    : "https://" + raw;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("链接格式不对");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("只支持 http/https 链接");
  }

  // Anything outside the known kinds is filed under 其他 rather than vanishing
  // from the grouped view.
  const kind = isResourceKind(input.kind) ? input.kind : "other";

  return mutate<Resource>((db) => {
    const item: Resource = {
      id: randomBytes(8).toString("hex"),
      title: title.slice(0, 80),
      url: parsed.href,
      kind,
      note: input.note?.trim().slice(0, 200) || undefined,
      addedBy: input.addedBy,
      createdAt: new Date().toISOString(),
    };
    db.resources.push(item);
    return { data: db, result: item };
  });
}

export async function archiveResource(id: string, actorId: string) {
  await mutate<null>((db) => {
    const actor = db.members.find((m) => m.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以删除" };
    const item = db.resources.find((r) => r.id === id);
    if (!item) return { error: "资源不存在" };
    item.archivedAt = new Date().toISOString();
    audit(db, { actorId, action: "resource.archive", target: id });
    return { data: db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export type ProjectView = Project & {
  owner: string;
  helperNames: string[];
  mine: boolean;
};

export async function listProjects(viewerId: string): Promise<ProjectView[]> {
  const db = await readDb();
  const byId = new Map(db.members.map((m) => [m.id, m] as const));
  return db.projects
    .filter((item) => !item.archivedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((item) => ({
      ...item,
      owner: byId.get(item.ownerId)?.profile.name ?? "成员",
      helperNames: item.helpers
        .map((id) => byId.get(id)?.profile.name)
        .filter((name): name is string => !!name),
      mine: item.ownerId === viewerId || item.helpers.includes(viewerId),
    }));
}

export async function createProject(input: {
  ownerId: string;
  title: string;
  summary?: string;
  status?: Project["status"];
  links?: { label: string; href: string }[];
}): Promise<Project> {
  const title = input.title.trim();
  if (!title) throw new Error("请填写项目名");

  return mutate<Project>((db) => {
    const owner = db.members.find((m) => m.id === input.ownerId);
    if (!owner) return { error: "成员不存在" };
    const now = new Date().toISOString();
    const project: Project = {
      id: randomBytes(8).toString("hex"),
      title: title.slice(0, 80),
      summary: input.summary?.trim().slice(0, 500) || undefined,
      status: input.status ?? "idea",
      ownerId: input.ownerId,
      helpers: [],
      links: (input.links ?? []).slice(0, 3),
      createdAt: now,
      updatedAt: now,
    };
    db.projects.push(project);
    return { data: db, result: project };
  });
}

export async function joinProject(projectId: string, memberId: string) {
  await mutate<null>((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project || project.archivedAt) return { error: "项目不存在" };
    if (project.ownerId === memberId) return { error: "你是发起人" };
    if (project.helpers.includes(memberId)) return { data: db, result: null };

    project.helpers.push(memberId);
    project.updatedAt = new Date().toISOString();
    const who =
      db.members.find((m) => m.id === memberId)?.profile.name ?? "有人";
    pushNotice(db, {
      memberId: project.ownerId,
      kind: "mention",
      text: who + " 加入了「" + project.title + "」",
      href: "/internal/projects",
    });
    return { data: db, result: null };
  });
}

export async function leaveProject(projectId: string, memberId: string) {
  await mutate<null>((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return { error: "项目不存在" };
    project.helpers = project.helpers.filter((id) => id !== memberId);
    project.updatedAt = new Date().toISOString();
    return { data: db, result: null };
  });
}

export async function setProjectStatus(
  projectId: string,
  status: Project["status"],
  actorId: string
) {
  await mutate<null>((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return { error: "项目不存在" };
    const actor = db.members.find((m) => m.id === actorId);
    if (project.ownerId !== actorId && actor?.role !== "admin") {
      return { error: "只有发起人或管理员可以改状态" };
    }
    project.status = status;
    project.updatedAt = new Date().toISOString();
    return { data: db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Asks: the "how do I reach this person" loop                         */
/* ------------------------------------------------------------------ */

const MAX_ASKS_PER_DAY = 5;

export type AskView = Ask & {
  from: { id: string; name: string; cohort?: string; avatar?: string };
  to: { id: string; name: string; cohort?: string; avatar?: string };
};

function askView(db: Database, ask: Ask): AskView {
  const person = (id: string) => {
    const member = db.members.find((item) => item.id === id);
    return {
      id,
      name: member?.profile.name || member?.name || "已离开的成员",
      cohort: member?.profile.cohort,
      avatar: member ? avatarUrl(member) : undefined,
    };
  };
  return { ...ask, from: person(ask.fromId), to: person(ask.toId) };
}

export async function createAsk(input: {
  fromId: string;
  toId: string;
  topic: string;
  message: string;
  helpWith?: string;
}): Promise<Ask> {
  const message = input.message.trim();
  const topic = input.topic.trim();
  if (!topic) throw new Error("写一句你想请教什么");
  if (message.length < 10) throw new Error("多写几句背景，对方才好回答");

  return mutate<Ask>((db) => {
    if (input.fromId === input.toId) return { error: "不能向自己求助" };
    const from = db.members.find((m) => m.id === input.fromId);
    const to = db.members.find((m) => m.id === input.toId);
    if (!from || !to) return { error: "成员不存在" };
    if ((to.profile.contact ?? "open") === "quiet") {
      return { error: "这位成员暂时不希望收到求助" };
    }
    const since = Date.now() - 86_400_000;
    const today = db.asks.filter(
      (ask) =>
        ask.fromId === input.fromId && new Date(ask.createdAt).getTime() > since
    ).length;
    if (today >= MAX_ASKS_PER_DAY) {
      return { error: `一天最多发起 ${MAX_ASKS_PER_DAY} 次求助，明天再来` };
    }

    const ask: Ask = {
      id: randomBytes(8).toString("hex"),
      fromId: input.fromId,
      toId: input.toId,
      topic: topic.slice(0, 80),
      message: message.slice(0, 1200),
      helpWith: input.helpWith?.slice(0, 40),
      status: "open",
      createdAt: new Date().toISOString(),
      replies: [],
    };
    db.asks.push(ask);
    pushNotice(db, {
      memberId: input.toId,
      kind: "ask",
      text: `${from.profile.name} 向你求助：${ask.topic}`,
      href: "/internal/asks",
    });
    return { data: db, result: ask };
  });
}

export async function listAsks(memberId: string): Promise<{
  incoming: AskView[];
  outgoing: AskView[];
}> {
  const db = await readDb();
  const sort = (rows: Ask[]) =>
    rows
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((ask) => askView(db, ask));
  return {
    incoming: sort(db.asks.filter((ask) => ask.toId === memberId)),
    outgoing: sort(db.asks.filter((ask) => ask.fromId === memberId)),
  };
}

export async function setAskStatus(
  askId: string,
  actorId: string,
  status: Ask["status"]
): Promise<void> {
  await mutate<null>((db) => {
    const ask = db.asks.find((item) => item.id === askId);
    if (!ask) return { error: "求助不存在" };
    if (ask.toId !== actorId) return { error: "只有被求助的人可以改状态" };
    ask.status = status;
    if (status === "accepted") ask.answeredAt = new Date().toISOString();
    pushNotice(db, {
      memberId: ask.fromId,
      kind: "ask",
      text:
        status === "accepted"
          ? `你的求助「${ask.topic}」已被接受`
          : status === "declined"
            ? `「${ask.topic}」这次没能安排上`
            : `「${ask.topic}」已关闭`,
      href: "/internal/asks",
    });
    return { data: db, result: null };
  });
}

export async function replyAsk(
  askId: string,
  actorId: string,
  body: string
): Promise<void> {
  const text = body.trim();
  if (!text) throw new Error("写点什么再发");
  await mutate<null>((db) => {
    const ask = db.asks.find((item) => item.id === askId);
    if (!ask) return { error: "求助不存在" };
    if (ask.toId !== actorId && ask.fromId !== actorId) {
      return { error: "这不是你的求助" };
    }
    if (ask.status !== "accepted" && ask.status !== "open") {
      return { error: "这个求助已经关闭" };
    }
    // First reply from the recipient implicitly accepts.
    if (ask.toId === actorId && ask.status === "open") {
      ask.status = "accepted";
      ask.answeredAt = new Date().toISOString();
    }
    ask.replies.push({
      id: randomBytes(6).toString("hex"),
      authorId: actorId,
      body: text.slice(0, 2000),
      createdAt: new Date().toISOString(),
    });
    const otherId = ask.toId === actorId ? ask.fromId : ask.toId;
    const who = db.members.find((m) => m.id === actorId)?.profile.name ?? "有人";
    pushNotice(db, {
      memberId: otherId,
      kind: "ask",
      text: `${who} 回复了「${ask.topic}」`,
      href: "/internal/asks",
    });
    return { data: db, result: null };
  });
}

/** Members who can plausibly help with a topic, used to suggest people. */
export async function suggestHelpers(
  viewerId: string,
  limit = 4
): Promise<PublicProfile[]> {
  const db = await readDb();
  const viewer = db.members.find((m) => m.id === viewerId);
  const wanted = new Set(
    [...(viewer?.profile.lookingFor ?? []), ...(viewer?.profile.interests ?? [])]
      .map((tag) => tag.toLowerCase())
  );

  return db.members
    .filter((m) => m.id !== viewerId && m.profile.visible)
    .filter((m) => (m.profile.contact ?? "open") !== "quiet")
    .map((member) => {
      const tags = [
        ...(member.profile.helpWith ?? []),
        ...(member.profile.interests ?? []),
      ];
      const score = tags.filter((tag) => wanted.has(tag.toLowerCase())).length;
      return { member, score };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.member.profile.helpWith?.length ?? 0) -
          (a.member.profile.helpWith?.length ?? 0)
    )
    .slice(0, limit)
    .map(({ member }) => publicProfile(member));
}

/* ------------------------------------------------------------------ */
/* Experiences: the knowledge that otherwise graduates away            */
/* ------------------------------------------------------------------ */

export type ExperienceView = Experience & {
  author: { id: string; name: string; cohort?: string; avatar?: string };
};

export const experienceKinds = ["申请", "求职", "课程", "论文", "项目", "其他"] as const;

export async function listExperiences(filter?: {
  kind?: string;
  school?: string;
  query?: string;
}): Promise<ExperienceView[]> {
  const db = await readDb();
  const needle = filter?.query?.trim().toLowerCase();
  const byId = new Map(db.members.map((m) => [m.id, m] as const));

  return db.experiences
    .filter((item) => !item.archivedAt)
    .filter((item) => (filter?.kind ? item.kind === filter.kind : true))
    .filter((item) =>
      filter?.school ? item.school === filter.school : true
    )
    .filter((item) => {
      if (!needle) return true;
      return [
        item.title,
        item.body,
        item.school,
        item.company,
        item.result,
        ...item.tags,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => {
      const author = byId.get(item.authorId);
      return {
        ...item,
        author: {
          id: item.authorId,
          name: author?.profile.name || author?.name || "已离开的成员",
          cohort: author?.profile.cohort,
          avatar: author?.profile.avatar
            ? `/internal/avatars/${item.authorId}?v=${encodeURIComponent(author?.profile.avatar ?? "")}`
            : undefined,
        },
      };
    });
}

export async function findExperience(id: string): Promise<ExperienceView | undefined> {
  const rows = await listExperiences();
  return rows.find((row) => row.id === id);
}

export async function createExperience(input: {
  authorId: string;
  kind: Experience["kind"];
  title: string;
  body: string;
  school?: string;
  company?: string;
  year?: string;
  result?: string;
  tags?: string[];
}): Promise<Experience> {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) throw new Error("请填写标题");
  if (body.length < 40) throw new Error("正文至少写 40 字，别人才用得上");

  return mutate<Experience>((db) => {
    const author = db.members.find((m) => m.id === input.authorId);
    if (!author) return { error: "成员不存在" };
    const now = new Date().toISOString();
    const item: Experience = {
      id: randomBytes(8).toString("hex"),
      authorId: input.authorId,
      kind: input.kind,
      title: title.slice(0, 120),
      body: body.slice(0, 20_000),
      school: input.school?.trim().slice(0, 80) || undefined,
      company: input.company?.trim().slice(0, 80) || undefined,
      year: (input.year ?? "").trim().slice(0, 10) || String(new Date().getFullYear()),
      result: input.result?.trim().slice(0, 120) || undefined,
      tags: (input.tags ?? []).slice(0, 8).map((tag) => tag.slice(0, 24)),
      createdAt: now,
      updatedAt: now,
      verifiedAt: now,
    };
    db.experiences.push(item);
    return { data: db, result: item };
  });
}

export async function updateExperience(
  id: string,
  actorId: string,
  patch: Partial<Pick<Experience, "title" | "body" | "result" | "tags" | "year">>
): Promise<void> {
  await mutate<null>((db) => {
    const item = db.experiences.find((row) => row.id === id);
    if (!item) return { error: "文章不存在" };
    const actor = db.members.find((m) => m.id === actorId);
    if (item.authorId !== actorId && actor?.role !== "admin") {
      return { error: "只能改自己写的" };
    }
    if (typeof patch.title === "string" && patch.title.trim()) {
      item.title = patch.title.trim().slice(0, 120);
    }
    if (typeof patch.body === "string" && patch.body.trim().length >= 40) {
      item.body = patch.body.trim().slice(0, 20_000);
    }
    if (typeof patch.result === "string") item.result = patch.result.trim().slice(0, 120);
    if (typeof patch.year === "string") item.year = patch.year.trim().slice(0, 10);
    if (Array.isArray(patch.tags)) item.tags = patch.tags.slice(0, 8);
    item.updatedAt = new Date().toISOString();
    return { data: db, result: null };
  });
}

/** "Still true as of today" — resets the staleness clock. */
export async function verifyExperience(id: string, actorId: string) {
  await mutate<null>((db) => {
    const item = db.experiences.find((row) => row.id === id);
    if (!item) return { error: "文章不存在" };
    if (item.authorId !== actorId) {
      const actor = db.members.find((m) => m.id === actorId);
      if (actor?.role !== "admin") return { error: "只有作者可以确认" };
    }
    item.verifiedAt = new Date().toISOString();
    return { data: db, result: null };
  });
}

/**
 * Turns an answered ask into a public experience post.
 *
 * A good one-to-one answer is wasted if it only ever reaches one junior. This
 * copies both sides into a draft the recipient can edit before publishing — it
 * is a starting point, not an automatic publication.
 */
export async function askToExperienceDraft(
  askId: string,
  actorId: string
): Promise<{ title: string; body: string }> {
  const db = await readDb();
  const ask = db.asks.find((item) => item.id === askId);
  if (!ask) throw new Error("求助不存在");
  if (ask.toId !== actorId && ask.fromId !== actorId) {
    throw new Error("这不是你的求助");
  }
  if (ask.replies.length === 0) throw new Error("这条求助还没有回复，先聊完再沉淀");

  const nameOf = (id: string) =>
    db.members.find((member) => member.id === id)?.profile.name ?? "成员";
  const parts = [
    `## 有人问`,
    ask.message,
    "",
    `## 回答`,
    ...ask.replies.map((reply) => `**${nameOf(reply.authorId)}**：${reply.body}`),
    "",
    "## 补充",
    "",
  ];
  return {
    title: ask.topic.slice(0, 120),
    body: parts.join("\n").slice(0, 20_000),
  };
}

export async function archiveExperience(id: string, actorId: string) {
  await mutate<null>((db) => {
    const item = db.experiences.find((row) => row.id === id);
    if (!item) return { error: "文章不存在" };
    const actor = db.members.find((m) => m.id === actorId);
    if (item.authorId !== actorId && actor?.role !== "admin") {
      return { error: "只能归档自己写的" };
    }
    item.archivedAt = new Date().toISOString();
    audit(db, { actorId, action: "experience.archive", target: id });
    return { data: db, result: null };
  });
}

/** Schools and companies people have written about, for the destinations page. */
export async function destinationGroups(): Promise<
  {
    name: string;
    kind: "school" | "company";
    members: PublicProfile[];
    experiences: ExperienceView[];
  }[]
> {
  const db = await readDb();
  const experiences = await listExperiences();
  const groups = new Map<
    string,
    { name: string; kind: "school" | "company"; ids: Set<string>; experiences: ExperienceView[] }
  >();

  for (const member of db.members) {
    if (!member.profile.visible) continue;
    for (const edu of member.profile.education ?? []) {
      const name = canonicalSchool(edu.school);
      if (!name) continue;
      const key = `school:${name}`;
      const group =
        groups.get(key) ?? { name, kind: "school" as const, ids: new Set<string>(), experiences: [] };
      group.ids.add(member.id);
      groups.set(key, group);
    }
    const now = member.profile.now;
    if (now) {
      // Two shapes are common in the wild:
      //   "量化研究员 @ 某基金"  → the org follows the @
      //   "Citadel · 量化研究员" → the org comes before the separator
      // Treating everything before `@` as the company filed people under
      // "量化研究员" and "在读". Prefer the segment after an `@`, else the
      // first segment, and ignore generic words that are not orgs.
      const parts = now.split(/[·|@]/).map((part) => part.trim()).filter(Boolean);
      const at = now.indexOf("@");
      const candidate = at >= 0 ? parts[1] : parts[0];
      const company =
        candidate && !/^(在读|深造|实习|工作|间隔年|校友|学生|研究生|本科生)$/.test(candidate)
          ? candidate
          : undefined;
      if (company && company.length > 1 && company.length < 40) {
        const key = `company:${company}`;
        const group =
          groups.get(key) ?? {
            name: company,
            kind: "company" as const,
            ids: new Set<string>(),
            experiences: [],
          };
        group.ids.add(member.id);
        groups.set(key, group);
      }
    }
  }

  for (const experience of experiences) {
    for (const [name, kind] of [
      [experience.school, "school"],
      [experience.company, "company"],
    ] as const) {
      if (!name) continue;
      const key = `${kind}:${name}`;
      const group = groups.get(key);
      if (group) group.experiences.push(experience);
    }
  }

  return [...groups.values()]
    .map((group) => ({
      name: group.name,
      kind: group.kind,
      members: db.members
        .filter((member) => group.ids.has(member.id))
        .map((member) => publicProfile(member)),
      experiences: group.experiences,
    }))
    .sort((a, b) => {
      // The home university is where everybody started, so it sinks to the end:
      // the useful signal on this page is where people went *after* SWUFE.
      const homeRank = (name: string) => (name.includes("西南财经") ? 1 : 0);
      return (
        homeRank(a.name) - homeRank(b.name) ||
        b.members.length - a.members.length ||
        a.name.localeCompare(b.name)
      );
    });
}

/* ------------------------------------------------------------------ */
/* Dashboard aggregates                                                */
/* ------------------------------------------------------------------ */

export async function dashboard(memberId: string) {
  const db = await readDb();
  const recentMembers = [...db.members]
    .filter((member) => member.profile.visible)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4)
    .map((member) => publicProfile(member));

  const pendingAsks = db.asks.filter(
    (ask) => ask.toId === memberId && (ask.status === "open" || ask.status === "accepted")
  ).length;

  const suggestions = await suggestHelpers(memberId, 3);

  return {
    members: db.members.length,
    recentMembers,
    pendingAsks,
    suggestions,
    experiences: db.experiences.filter((item) => !item.archivedAt).length,
  };
}

/** Monthly counts of activity, for the yearbook and the dashboard sparkline. */
export async function activityByMonth(months = 6) {
  const db = await readDb();
  const buckets: { key: string; posts: number; events: number; experiences: number; members: number }[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}`,
      posts: 0,
      events: 0,
      experiences: 0,
      members: 0,
    });
  }
  const touch = (iso: string, key: "posts" | "events" | "experiences" | "members") => {
    const label = yearOf(iso) + "." + iso.slice(5, 7);
    const bucket = buckets.find((item) => item.key === label);
    if (bucket) bucket[key] += 1;
  };
  for (const post of db.posts) if (!post.deletedAt) touch(post.createdAt, "posts");
  for (const event of db.events) if (!event.cancelledAt) touch(event.startsAt, "events");
  for (const item of db.experiences) if (!item.archivedAt) touch(item.createdAt, "experiences");
  for (const member of db.members) touch(member.createdAt, "members");
  return buckets;
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export type SearchHit = {
  kind: "post" | "member" | "project" | "resource" | "event" | "experience";
  title: string;
  snippet?: string;
  href: string;
};

export async function search(query: string): Promise<SearchHit[]> {
  const terms = tokenise(query);
  if (terms.length === 0) return [];
  const matches = (haystack: string) => matchesAll(haystack, terms);

  const db = await readDb();
  const hits: SearchHit[] = [];
  const nameOf = (id: string) =>
    db.members.find((m) => m.id === id)?.profile.name ?? "成员";

  for (const post of db.posts) {
    if (post.deletedAt) continue;
    if (!matches(post.body)) continue;
    hits.push({
      kind: "post",
      title: nameOf(post.authorId),
      snippet: post.body.slice(0, 160),
      href: "/internal/feed#" + post.id,
    });
  }

  for (const member of db.members) {
    if (!member.profile.visible) continue;
    const hay = [
      member.profile.name,
      member.profile.program,
      member.profile.now,
      member.profile.city,
      member.profile.country,
      member.profile.bio,
      ...(member.profile.helpWith ?? []),
      ...(member.profile.interests ?? []),
      ...(member.profile.skills ?? []),
      ...(member.profile.education ?? []).flatMap((edu) => [edu.school, edu.field]),
      ...(member.profile.timeline ?? []).flatMap((entry) => [entry.org, entry.title]),
    ]
      .filter(Boolean)
      .join(" ");
    if (!matches(hay)) continue;
    hits.push({
      kind: "member",
      title: member.profile.name,
      snippet: [member.profile.program, member.profile.city]
        .filter(Boolean)
        .join(" · "),
      href: "/internal/members/" + member.id,
    });
  }

  for (const announcement of db.announcements) {
    if (announcement.archivedAt) continue;
    const hay = [announcement.title, announcement.body].filter(Boolean).join(" ");
    if (!matches(hay)) continue;
    hits.push({
      kind: "post",
      title: announcement.title,
      snippet: announcement.body.slice(0, 160),
      href: "/internal/announcements#" + announcement.id,
    });
  }

  for (const item of db.experiences) {
    if (item.archivedAt) continue;
    const hay = [item.title, item.body, item.school, item.company, ...item.tags]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!matches(hay)) continue;
    hits.push({
      kind: "experience",
      title: item.title,
      snippet: [item.school ?? item.company, item.year].filter(Boolean).join(" · "),
      href: "/internal/experiences/" + item.id,
    });
  }

  for (const project of db.projects) {
    if (project.archivedAt) continue;
    const hay = project.title + " " + (project.summary ?? "");
    if (!matches(hay)) continue;
    hits.push({
      kind: "project",
      title: project.title,
      snippet: project.summary?.slice(0, 160),
      href: "/internal/projects#" + project.id,
    });
  }

  for (const resource of db.resources) {
    if (resource.archivedAt) continue;
    const hay = resource.title + " " + (resource.note ?? "");
    if (!matches(hay)) continue;
    hits.push({
      kind: "resource",
      title: resource.title,
      snippet: resource.note?.slice(0, 160),
      href: "/internal/resources#" + resource.id,
    });
  }

  for (const event of db.events) {
    if (event.cancelledAt) continue;
    const hay = [event.title, event.body, event.place].filter(Boolean).join(" ");
    if (!matches(hay)) continue;
    hits.push({
      kind: "event",
      title: event.title,
      snippet: event.place,
      href: "/internal/events#" + event.id,
    });
  }

  return hits.slice(0, 40);
}

/* ------------------------------------------------------------------ */
/* Export / import / restore                                           */
/* ------------------------------------------------------------------ */

/**
 * The avatar files, base64-encoded, keyed by filename.
 *
 * `members.json` only stores the filename, so a backup of the JSON alone
 * restored every profile with a broken photo. The bundle carries the bytes.
 */
export async function exportAvatars(): Promise<Record<string, string>> {
  try {
    const entries = await fs.readdir(AVATAR_DIR);
    const out: Record<string, string> = {};
    for (const entry of entries) {
      if (entry.startsWith(".")) continue;
      const bytes = await fs.readFile(path.join(AVATAR_DIR, entry));
      // A soft cap: an oversized photo would make the backup file unmanageable.
      if (bytes.byteLength > 600 * 1024) continue;
      out[entry] = bytes.toString("base64");
    }
    return out;
  } catch {
    return {};
  }
}

/** Restores avatar files from a bundle. Unknown or unsafe names are skipped. */
export async function importAvatars(
  files: Record<string, string> | undefined
): Promise<number> {
  if (!files) return 0;
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  let written = 0;
  for (const [name, b64] of Object.entries(files)) {
    // Guard against a crafted bundle writing outside the avatar directory.
    if (!/^[A-Za-z0-9._-]+\.(jpg|png|webp)$/.test(name)) continue;
    try {
      await fs.writeFile(
        path.join(AVATAR_DIR, name),
        Buffer.from(b64, "base64")
      );
      written += 1;
    } catch {
      // A single unreadable avatar must not abort a whole restore.
    }
  }
  return written;
}

export async function exportDatabase(): Promise<Database> {
  return readDb();
}

/** Human-readable bundle: JSON plus a plain text dump of every message. */
export async function exportBundle(): Promise<{
  json: string;
  text: string;
}> {
  const db = await readDb();
  const name = (id: string) =>
    db.members.find((m) => m.id === id)?.profile.name ?? id;
  const lines: string[] = [
    "Swift Coding Club · 数据导出",
    "导出时间：" + new Date().toISOString(),
    `成员 ${db.members.length} · 动态 ${db.posts.length} · 经验 ${db.experiences.length} · 活动 ${db.events.length}`,
    "",
  ];
  for (const member of db.members) {
    lines.push("## 成员 · " + (member.profile.name || member.name));
    lines.push(`邮箱：${member.email}  届别：${member.profile.cohort ?? "-"}`);
    if (member.profile.headline) lines.push("简介：" + member.profile.headline);
    if (member.profile.now) lines.push("现在：" + member.profile.now);
    if (member.profile.bio) lines.push("", member.profile.bio);
    lines.push("");
  }
  for (const post of db.posts) {
    if (post.deletedAt) continue;
    lines.push(`- [${post.createdAt.slice(0, 10)}] ${name(post.authorId)}：${post.body}`);
  }
  lines.push("");
  for (const item of db.experiences) {
    if (item.archivedAt) continue;
    lines.push(`## ${item.title}（${item.kind} · ${item.authorId ? name(item.authorId) : ""}）`);
    lines.push(item.body, "");
  }
  // Include avatars so one file restores the whole site, photos included.
  const avatars = await exportAvatars();
  return {
    json: JSON.stringify({ ...db, avatars }, null, 2),
    text: lines.join("\n"),
  };
}

/**
 * Restores a whole database from an uploaded export. Validates the shape before
 * touching the live file so a wrong file cannot wipe the site.
 */
export async function importDatabase(raw: string): Promise<{ counts: Record<string, number> }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("这不是一个 JSON 文件");
  }
  const db = normaliseDatabase(parsed);
  if (!Array.isArray(db.members) || db.members.length === 0) {
    throw new Error("备份里没有成员，拒绝导入");
  }
  if (!db.members.every((member) => member?.id && member?.email && member?.passwordHash)) {
    throw new Error("成员数据不完整，拒绝导入");
  }
  const payload = parsed as { avatars?: Record<string, string> };
  await store.replace(db, "import");
  const avatars = await importAvatars(payload.avatars);
  return {
    counts: {
      ...Object.fromEntries(
        arrays.map((key) => [key, (db[key] as unknown[]).length])
      ),
      avatars,
    },
  };
}
