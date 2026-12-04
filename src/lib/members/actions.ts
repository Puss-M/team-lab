"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { findPlace } from "./places";
import {
  countMembers,
  createInvite,
  createMember,
  findInvite,
  findMemberByEmail,
  inviteStatus,
  revokeInvite,
  updateProfile,
  verifyPassword,
  setRole,
  createPost,
  toggleLike,
  createAnnouncement,
  archiveAnnouncement,
  createEvent,
  toggleAttendance,
  cancelEvent,
  createResource,
  archiveResource,
  createProject,
  joinProject,
  leaveProject,
  setProjectStatus,
  markNoticesRead,
  type Project,
  deletePost as removePost,
  type Profile,
} from "./store";
import {
  clearSessionCookie,
  currentMember,
  requireAdmin,
  setSessionCookie,
} from "./session";

export type FormState = { error?: string; ok?: boolean; message?: string };

const fail = (error: string): FormState => ({ error });

/* ------------------------------------------------------------------ */
/* Sign in / sign up / sign out                                        */
/* ------------------------------------------------------------------ */

export async function signInAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const member = await findMemberByEmail(email);
  if (!member || !(await verifyPassword(password, member.passwordHash))) {
    return fail("邮箱或密码不正确");
  }

  await setSessionCookie(member.id);
  redirect("/internal/feed");
}

export async function signUpAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "");
  const inviteCode = String(formData.get("code") ?? "").trim().toUpperCase();
  const allowBootstrap = (await countMembers()) === 0;

  if (!allowBootstrap) {
    if (!inviteCode) return fail("请填写邀请码");
    const invite = await findInvite(inviteCode);
    if (!invite) return fail("邀请码不存在");
    const status = inviteStatus(invite);
    if (status === "revoked") return fail("这个邀请码已被撤销");
    if (status === "expired") return fail("这个邀请码已过期");
    if (status === "full") return fail("这个邀请码的名额已用完");
  }

  try {
    const member = await createMember({
      email,
      password,
      name,
      inviteCode: allowBootstrap ? undefined : inviteCode,
      allowBootstrap,
    });
    await setSessionCookie(member.id);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "注册失败");
  }

  redirect("/internal/welcome");
}

export async function signOutAction() {
  await clearSessionCookie();
  redirect("/");
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

const ALLOWED_HOSTS = new Set([
  "github.com",
  "www.github.com",
  "linkedin.com",
  "www.linkedin.com",
  "x.com",
  "twitter.com",
  "scholar.google.com",
  "zhihu.com",
  "www.zhihu.com",
  "orcid.org",
]);

function safeLinks(raw: FormDataEntryValue[]): Profile["links"] {
  return raw
    .map((value) => String(value).trim())
    .filter(Boolean)
    .slice(0, 4)
    .flatMap((value) => {
      const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
      try {
        const url = new URL(withScheme);
        if (url.protocol !== "https:" && url.protocol !== "http:") return [];
        if (!ALLOWED_HOSTS.has(url.hostname)) return [];
        return [{ label: url.hostname.replace(/^www\./, ""), href: url.href }];
      } catch {
        return [];
      }
    });
}

export async function updateProfileAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  const latRaw = String(formData.get("lat") ?? "").trim();
  const lngRaw = String(formData.get("lng") ?? "").trim();
  const lat = latRaw ? Number(latRaw) : undefined;
  const lng = lngRaw ? Number(lngRaw) : undefined;

  if (
    (lat !== undefined && !Number.isFinite(lat)) ||
    (lng !== undefined && !Number.isFinite(lng))
  ) {
    return fail("经纬度需要是数字");
  }

  const city = String(formData.get("city") ?? "").trim();
  // Known cities carry their country so the directory can group by place.
  const known = findPlace(city);
  const country = String(formData.get("country") ?? "").trim() || known?.country || "";

  try {
    await updateProfile(member.id, {
      name: String(formData.get("name") ?? ""),
      cohort: String(formData.get("cohort") ?? ""),
      program: String(formData.get("program") ?? ""),
      city,
      country,
      now: String(formData.get("now") ?? ""),
      bio: String(formData.get("bio") ?? ""),
      visible: formData.get("visible") === "on",
      lat,
      lng,
      links: safeLinks(formData.getAll("links")),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "保存失败");
  }

  revalidatePath("/internal");
  revalidatePath("/internal/me");
  return { ok: true, message: "已保存" };
}

/* ------------------------------------------------------------------ */
/* Feed                                                               */
/* ------------------------------------------------------------------ */

export async function postAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  try {
    await createPost({
      authorId: member.id,
      body: String(formData.get("body") ?? ""),
      topic: String(formData.get("topic") ?? "") || undefined,
      parentId: String(formData.get("parentId") ?? "") || undefined,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "发布失败");
  }

  revalidatePath("/internal/feed");
  return { ok: true };
}

export async function likeAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await toggleLike(id, member.id);
  } catch {
    // A missing post is not worth surfacing; the refresh below corrects the view.
  }
  revalidatePath("/internal/feed");
}

export async function deletePostAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await removePost(id, member.id);
  } catch {
    // Ignore: the list re-render is the source of truth.
  }
  revalidatePath("/internal/feed");
}

/* ------------------------------------------------------------------ */
/* Admin: invites                                                      */
/* ------------------------------------------------------------------ */

export async function createInviteAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  try {
    await requireAdmin();
  } catch {
    return fail("只有管理员可以生成邀请");
  }

  const note = String(formData.get("note") ?? "");
  const seats = Number(formData.get("seats") ?? 1);
  const days = Number(formData.get("days") ?? 7) || undefined;

  try {
    await createInvite({ note, seats, days });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "生成失败");
  }

  revalidatePath("/internal/invites");
  return { ok: true, message: "邀请已生成" };
}

export async function revokeInviteAction(formData: FormData) {
  try {
    await requireAdmin();
  } catch {
    return;
  }
  const code = String(formData.get("code") ?? "");
  await revokeInvite(code);
  revalidatePath("/internal/invites");
}

export async function promoteAction(formData: FormData) {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return;

  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "member") === "admin" ? "admin" : "member";
  if (id === admin.id && role === "member") return; // never demote yourself
  await setRole(id, role);
  revalidatePath("/internal/members");
}

/* ------------------------------------------------------------------ */
/* Announcements                                                       */
/* ------------------------------------------------------------------ */

export async function announceAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  try {
    await createAnnouncement({
      authorId: member.id,
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "发布失败");
  }

  revalidatePath("/internal/announcements");
  revalidatePath("/internal/feed");
  return { ok: true, message: "已发布" };
}

export async function archiveAnnouncementAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await archiveAnnouncement(id, member.id);
  } catch {
    // The re-render below is the source of truth.
  }
  revalidatePath("/internal/announcements");
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export async function eventAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  const capacityRaw = String(formData.get("capacity") ?? "").trim();

  try {
    await createEvent({
      authorId: member.id,
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      startsAt: String(formData.get("startsAt") ?? ""),
      place: String(formData.get("place") ?? ""),
      link: String(formData.get("link") ?? ""),
      capacity: capacityRaw ? Number(capacityRaw) : undefined,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "创建失败");
  }

  revalidatePath("/internal/events");
  return { ok: true, message: "已创建" };
}

export async function attendAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await toggleAttendance(id, member.id);
  } catch {
    // Full or missing: the refreshed list shows the truth.
  }
  revalidatePath("/internal/events");
}

export async function cancelEventAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await cancelEvent(id, member.id);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/events");
}

/* ------------------------------------------------------------------ */
/* Resources                                                           */
/* ------------------------------------------------------------------ */

export async function resourceAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  try {
    await createResource({
      addedBy: member.id,
      title: String(formData.get("title") ?? ""),
      url: String(formData.get("url") ?? ""),
      kind: String(formData.get("kind") ?? "other"),
      note: String(formData.get("note") ?? ""),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "添加失败");
  }

  revalidatePath("/internal/resources");
  return { ok: true, message: "已添加" };
}

export async function archiveResourceAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await archiveResource(id, member.id);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/resources");
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export async function projectAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  const statusRaw = String(formData.get("status") ?? "idea") as Project["status"];

  try {
    await createProject({
      ownerId: member.id,
      title: String(formData.get("title") ?? ""),
      summary: String(formData.get("summary") ?? ""),
      status: statusRaw,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "创建失败");
  }

  revalidatePath("/internal/projects");
  return { ok: true, message: "已创建" };
}

export async function joinProjectAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "join");
  if (!id) return;
  try {
    if (intent === "leave") await leaveProject(id, member.id);
    else await joinProject(id, member.id);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/projects");
}

export async function projectStatusAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as Project["status"];
  if (!id || !status) return;
  try {
    await setProjectStatus(id, status, member.id);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/projects");
}

/* ------------------------------------------------------------------ */
/* Notices                                                             */
/* ------------------------------------------------------------------ */

export async function markNoticesReadAction() {
  const member = await currentMember();
  if (!member) return;
  await markNoticesRead(member.id);
  revalidatePath("/internal/notices");
}
