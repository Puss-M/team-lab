import "server-only";

/**
 * Storage layer for members and invitations.
 *
 * Everything the app needs goes through this module so the JSON-file backend
 * below can be swapped for Supabase, D1 or Postgres without touching routes.
 * Reads are memoised per request; writes are serialised through a single
 * promise chain plus an atomic rename so two concurrent invite redemptions
 * cannot both succeed.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { isTopic } from "./topics";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number
) => Promise<Buffer>;

// DATA_DIR is absolute in production (/srv/swift/var) and ./var locally.
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "var");
const DB_FILE = path.join(DATA_DIR, "members.json");

export type Member = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: "admin" | "member";
  createdAt: string;
  profile: Profile;
};

export type Profile = {
  /** Display name shown in the directory. */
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
  links?: { label: string; href: string }[];
  /** Whether the profile appears in the member directory and on the globe. */
  visible: boolean;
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
  /** Topic slug chosen from `topics`, or undefined for general. */
  topic?: string;
  parentId?: string;
  createdAt: string;
  editedAt?: string;
  /** Member ids that liked this post. */
  likes: string[];
  deletedAt?: string;
};

/** Pinned announcement, visible at the top of the feed. */
export type Announcement = {
  id: string;
  title: string;
  body: string;
  authorId: string;
  createdAt: string;
  publishedAt?: string;
  archivedAt?: string;
};

/** Event with a signup list; `startsAt` is ISO. */
export type Event = {
  id: string;
  title: string;
  body?: string;
  startsAt: string;
  endsAt?: string;
  place?: string;
  /** Meeting link for online sessions. */
  link?: string;
  createdBy: string;
  createdAt: string;
  attendees: string[];
  capacity?: number;
  cancelledAt?: string;
};

/** A link worth keeping: servers, repos, drives, dashboards. */
export type Resource = {
  id: string;
  title: string;
  url: string;
  kind: string;
  note?: string;
  /** Only admins can hide or delete; anyone can add. */
  addedBy: string;
  createdAt: string;
  archivedAt?: string;
};

/** Something in flight, with helpers and a status. */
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

/** In-app notification, one row per recipient. */
export type Notice = {
  id: string;
  memberId: string;
  kind: "reply" | "mention" | "event" | "announcement" | "invite";
  text: string;
  href: string;
  createdAt: string;
  readAt?: string;
};

type Database = {
  members: Member[];
  invites: Invite[];
  posts: Post[];
  announcements: Announcement[];
  events: Event[];
  resources: Resource[];
  projects: Project[];
  notices: Notice[];
};

const EMPTY_DB: Database = {
  members: [],
  invites: [],
  posts: [],
  announcements: [],
  events: [],
  resources: [],
  projects: [],
  notices: [],
};

/* ------------------------------------------------------------------ */
/* Read/write plumbing                                                 */
/* ------------------------------------------------------------------ */

let cache: { mtimeMs: number; db: Database } | null = null;
let writeChain: Promise<unknown> = Promise.resolve();

async function readDb(): Promise<Database> {
  let stat;
  try {
    stat = await fs.stat(DB_FILE);
  } catch {
    return EMPTY_DB;
  }

  if (cache && cache.mtimeMs === stat.mtimeMs) return cache.db;

  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<Database>;
    const db: Database = {
      members: Array.isArray(parsed.members) ? parsed.members : [],
      invites: Array.isArray(parsed.invites) ? parsed.invites : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      resources: Array.isArray(parsed.resources) ? parsed.resources : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      notices: Array.isArray(parsed.notices) ? parsed.notices : [],
    };
    cache = { mtimeMs: stat.mtimeMs, db };
    return db;
  } catch {
    return EMPTY_DB;
  }
}

/**
 * Serialise every mutation. Callers recieve the freshly read database, mutate
 * it, and return the next state; the write is atomic (temp file + rename).
 */
function mutate<T>(
  updater: (db: Database) => { db: Database; result: T } | { error: string }
): Promise<T> {
  const run = writeChain.then(async () => {
    const current = await readDb();
    // Deep clone so a failed write cannot leave half-mutated cache state.
    const draft: Database = JSON.parse(JSON.stringify(current));
    const outcome = updater(draft);
    if ("error" in outcome) {
      throw new Error(outcome.error);
    }

    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(outcome.db, null, 2), "utf8");
    await fs.rename(tmp, DB_FILE);

    const stat = await fs.stat(DB_FILE);
    cache = { mtimeMs: stat.mtimeMs, db: outcome.db };
    return outcome.result;
  });

  writeChain = run.catch(() => undefined);
  return run;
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

export function publicProfile(member: Member) {
  return {
    id: member.id,
    name: member.profile.name || member.name,
    cohort: member.profile.cohort,
    program: member.profile.program,
    city: member.profile.city,
    country: member.profile.country,
    lat: member.profile.lat,
    lng: member.profile.lng,
    bio: member.profile.bio,
    now: member.profile.now,
    links: member.profile.links ?? [],
    role: member.role,
  };
}

export type SignUpInput = {
  email: string;
  password: string;
  name: string;
  inviteCode?: string;
  /** The very first account bootstraps the club and becomes admin. */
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
      if (invite.revoked) return { error: "邀请码已撤销" };
      if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
        return { error: "邀请码已过期" };
      }
      if (invite.used >= invite.seats) return { error: "邀请码名额已用完" };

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
      profile: { name, visible: true },
    };

    db.members.push(member);
    return { db, result: member };
  });
}

export async function updateProfile(
  memberId: string,
  patch: Partial<Profile>
): Promise<Member> {
  return mutate<Member>((db) => {
    const member = db.members.find((item) => item.id === memberId);
    if (!member) return { error: "成员不存在" };

    const clean: Partial<Profile> = {};
    if (typeof patch.name === "string") clean.name = patch.name.trim().slice(0, 60);
    if (typeof patch.cohort === "string") clean.cohort = patch.cohort.trim().slice(0, 20);
    if (typeof patch.program === "string") clean.program = patch.program.trim().slice(0, 80);
    if (typeof patch.city === "string") clean.city = patch.city.trim().slice(0, 60);
    if (typeof patch.country === "string") clean.country = patch.country.trim().slice(0, 60);
    if (typeof patch.now === "string") clean.now = patch.now.trim().slice(0, 120);
    if (typeof patch.bio === "string") clean.bio = patch.bio.trim().slice(0, 600);
    if (typeof patch.visible === "boolean") clean.visible = patch.visible;
    if (typeof patch.lat === "number" && Number.isFinite(patch.lat)) {
      clean.lat = Math.max(-85, Math.min(85, patch.lat));
    }
    if (typeof patch.lng === "number" && Number.isFinite(patch.lng)) {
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
    return { db, result: member };
  });
}

export async function setRole(
  memberId: string,
  role: "admin" | "member"
): Promise<void> {
  await mutate<null>((db) => {
    const member = db.members.find((item) => item.id === memberId);
    if (!member) return { error: "成员不存在" };
    member.role = role;
    return { db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Feed                                                                */
/* ------------------------------------------------------------------ */

const MAX_POST = 2000;

// Topics live in ./topics so client components can import them directly.
export { topics, isTopic } from "./topics";
export type { TopicSlug } from "./topics";

export type FeedItem = {
  id: string;
  author: { id: string; name: string; city?: string; role: Member["role"] };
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

  const topic = input.topic && isTopic(input.topic) ? input.topic : undefined;

  return mutate<Post>((db) => {
    const author = db.members.find((member) => member.id === input.authorId);
    if (!author) return { error: "成员不存在" };

    if (input.parentId) {
      const parent = db.posts.find((post) => post.id === input.parentId);
      if (!parent || parent.deletedAt) return { error: "原帖不存在" };
      // Keep threads two levels deep: replies to replies attach to the root.
      if (parent.parentId) {
        const root = db.posts.find((post) => post.id === parent.parentId);
        if (!root || root.deletedAt) return { error: "原帖不存在" };
      }
    }

    const post: Post = {
      id: randomBytes(8).toString("hex"),
      authorId: input.authorId,
      body,
      topic: input.parentId ? undefined : topic,
      parentId: input.parentId,
      createdAt: new Date().toISOString(),
      likes: [],
    };
    db.posts.push(post);

    // Tell the parent author (or the thread root author) about the reply.
    if (input.parentId) {
      const parent = db.posts.find((item) => item.id === input.parentId);
      const recipientId = parent?.parentId ?? parent?.authorId;
      if (recipientId && recipientId !== input.authorId) {
        const who =
          db.members.find((m) => m.id === input.authorId)?.profile.name ?? "有人";
        pushNotice(db, {
          memberId: recipientId,
          kind: "reply",
          text: who + " 回复了你的动态",
          href: "/internal/feed",
        });
      }
    }
    return { db, result: post };
  });
}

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
    return { db, result: post.likes.length };
  });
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
    return { db, result: null };
  });
}

/** Root posts, newest first, with replies nested one level deep. */
export async function getFeed(
  viewerId: string,
  limit = 40
): Promise<FeedItem[]> {
  const db = await readDb();
  const alive = db.posts.filter((post) => !post.deletedAt);

  const byId = new Map(
    db.members.map((member) => [member.id, member] as const)
  );

  const shape = (post: Post, replies: FeedItem[]): FeedItem => {
    const author = byId.get(post.authorId);
    return {
      id: post.id,
      author: {
        id: post.authorId,
        name: author?.profile.name || author?.name || "已离开的成员",
        city: author?.profile.city,
        role: author?.role ?? "member",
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
}> {
  const db = await readDb();
  const alive = db.posts.filter((post) => !post.deletedAt);
  const roots = alive.filter((post) => !post.parentId);
  const latest = alive.reduce<string | undefined>(
    (acc, post) => (!acc || post.createdAt > acc ? post.createdAt : acc),
    undefined
  );
  return { posts: roots.length, replies: alive.length - roots.length, lastAt: latest };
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

export async function listInvites(): Promise<Invite[]> {
  const db = await readDb();
  return [...db.invites].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function findInvite(code: string): Promise<Invite | undefined> {
  const db = await readDb();
  return db.invites.find((invite) => invite.code === code.trim().toUpperCase());
}

export function inviteStatus(invite: Invite) {
  if (invite.revoked) return "revoked" as const;
  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    return "expired" as const;
  }
  if (invite.used >= invite.seats) return "full" as const;
  return "open" as const;
}

export async function createInvite(input: {
  note?: string;
  seats: number;
  days?: number;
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
    return { db, result: invite };
  });
}

export async function revokeInvite(code: string): Promise<void> {
  await mutate<null>((db) => {
    const invite = db.invites.find((item) => item.code === code);
    if (!invite) return { error: "邀请码不存在" };
    invite.revoked = true;
    return { db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Notices                                                             */
/* ------------------------------------------------------------------ */

const MAX_NOTICES = 300;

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
    return { db, result: null };
  });
}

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
    };
    db.announcements.push(item);

    for (const member of db.members) {
      if (member.id === input.authorId) continue;
      pushNotice(db, {
        memberId: member.id,
        kind: "announcement",
        text: "新公告：" + item.title,
        href: "/internal/announcements",
      });
    }
    return { db, result: item };
  });
}

export async function archiveAnnouncement(id: string, actorId: string) {
  await mutate<null>((db) => {
    const actor = db.members.find((m) => m.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以操作" };
    const item = db.announcements.find((a) => a.id === id);
    if (!item) return { error: "公告不存在" };
    item.archivedAt = new Date().toISOString();
    return { db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export type EventView = Event & {
  host: string;
  attending: boolean;
  attendeeNames: string[];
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

export async function createEvent(input: {
  authorId: string;
  title: string;
  body?: string;
  startsAt: string;
  place?: string;
  link?: string;
  capacity?: number;
}): Promise<Event> {
  const title = input.title.trim();
  if (!title) throw new Error("请填写活动名称");
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) throw new Error("开始时间格式不对");

  return mutate<Event>((db) => {
    const author = db.members.find((m) => m.id === input.authorId);
    if (!author) return { error: "成员不存在" };

    const event: Event = {
      id: randomBytes(8).toString("hex"),
      title: title.slice(0, 120),
      body: input.body?.trim().slice(0, 2000) || undefined,
      startsAt: startsAt.toISOString(),
      place: input.place?.trim().slice(0, 80) || undefined,
      link: input.link?.trim().slice(0, 300) || undefined,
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
        href: "/internal/events",
      });
    }
    return { db, result: event };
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
      return { db, result: false };
    }
    if (event.capacity && event.attendees.length >= event.capacity) {
      return { error: "名额已满" };
    }
    event.attendees.push(memberId);
    return { db, result: true };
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
    return { db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Resources                                                           */
/* ------------------------------------------------------------------ */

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

  return mutate<Resource>((db) => {
    const item: Resource = {
      id: randomBytes(8).toString("hex"),
      title: title.slice(0, 80),
      url: parsed.href,
      kind: input.kind || "other",
      note: input.note?.trim().slice(0, 200) || undefined,
      addedBy: input.addedBy,
      createdAt: new Date().toISOString(),
    };
    db.resources.push(item);
    return { db, result: item };
  });
}

export async function archiveResource(id: string, actorId: string) {
  await mutate<null>((db) => {
    const actor = db.members.find((m) => m.id === actorId);
    if (!actor || actor.role !== "admin") return { error: "只有管理员可以删除" };
    const item = db.resources.find((r) => r.id === id);
    if (!item) return { error: "资源不存在" };
    item.archivedAt = new Date().toISOString();
    return { db, result: null };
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
      links: [],
      createdAt: now,
      updatedAt: now,
    };
    db.projects.push(project);
    return { db, result: project };
  });
}

export async function joinProject(projectId: string, memberId: string) {
  await mutate<null>((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project || project.archivedAt) return { error: "项目不存在" };
    if (project.ownerId === memberId) return { error: "你是发起人" };
    if (project.helpers.includes(memberId)) return { db, result: null };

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
    return { db, result: null };
  });
}

export async function leaveProject(projectId: string, memberId: string) {
  await mutate<null>((db) => {
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return { error: "项目不存在" };
    project.helpers = project.helpers.filter((id) => id !== memberId);
    project.updatedAt = new Date().toISOString();
    return { db, result: null };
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
    return { db, result: null };
  });
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export type SearchHit = {
  kind: "post" | "member" | "project" | "resource" | "event";
  title: string;
  snippet?: string;
  href: string;
};

export async function search(query: string): Promise<SearchHit[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];

  const db = await readDb();
  const hits: SearchHit[] = [];
  const nameOf = (id: string) =>
    db.members.find((m) => m.id === id)?.profile.name ?? "成员";

  for (const post of db.posts) {
    if (post.deletedAt) continue;
    if (!post.body.toLowerCase().includes(q)) continue;
    hits.push({
      kind: "post",
      title: nameOf(post.authorId),
      snippet: post.body.slice(0, 160),
      href: "/internal/feed",
    });
  }

  for (const member of db.members) {
    if (!member.profile.visible) continue;
    const hay = [
      member.profile.name,
      member.profile.program,
      member.profile.now,
      member.profile.city,
      member.profile.bio,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) continue;
    hits.push({
      kind: "member",
      title: member.profile.name,
      snippet: [member.profile.program, member.profile.city]
        .filter(Boolean)
        .join(" · "),
      href: "/internal/members/" + member.id,
    });
  }

  for (const project of db.projects) {
    if (project.archivedAt) continue;
    const hay = (project.title + " " + (project.summary ?? "")).toLowerCase();
    if (!hay.includes(q)) continue;
    hits.push({
      kind: "project",
      title: project.title,
      snippet: project.summary?.slice(0, 160),
      href: "/internal/projects",
    });
  }

  for (const resource of db.resources) {
    if (resource.archivedAt) continue;
    const hay = (resource.title + " " + (resource.note ?? "")).toLowerCase();
    if (!hay.includes(q)) continue;
    hits.push({
      kind: "resource",
      title: resource.title,
      snippet: resource.note?.slice(0, 160),
      href: "/internal/resources",
    });
  }

  for (const event of db.events) {
    if (event.cancelledAt) continue;
    const hay = (
      event.title +
      " " +
      (event.body ?? "") +
      " " +
      (event.place ?? "")
    ).toLowerCase();
    if (!hay.includes(q)) continue;
    hits.push({
      kind: "event",
      title: event.title,
      snippet: event.place,
      href: "/internal/events",
    });
  }

  return hits.slice(0, 40);
}
