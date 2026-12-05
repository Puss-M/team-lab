"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { resolveCity } from "./places";
import {
  adminResetPassword,
  countMembers,
  createAsk,
  createExperience,
  createInvite,
  createMember,
  findInvite,
  findMemberByEmail,
  inviteStatus,
  revokeInvite,
  updateProfile,
  verifyPassword,
  changePassword,
  setRole,
  removeMember,
  createPost,
  postsToday,
  dailyPostLimit,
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
  saveAvatar,
  setAskStatus,
  replyAsk,
  updateExperience,
  verifyExperience,
  archiveExperience,
  exportBundle,
  importDatabase,
  recordAudit,
  type Project,
  type Profile,
  type Education,
  type Experience,
  type Ask,
  deletePost as removePost,
} from "./store";
import { listSnapshots, makeSnapshotNow } from "./db";
import {
  clearSessionCookie,
  currentMember,
  requireAdmin,
  setSessionCookie,
} from "./session";
import { hit, reset as resetAttempts, humanRetry } from "./rate";
import { parseTags } from "./pure";

export type FormState = { error?: string; ok?: boolean; message?: string };

const fail = (error: string): FormState => ({ error });

/* ------------------------------------------------------------------ */
/* Sign in / sign up / sign out                                        */
/* ------------------------------------------------------------------ */

export async function signInAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  // Five tries per ten minutes per email. Blocks online password guessing
  // without locking a fat-fingered member out for long.
  const limit = hit(`signin:${email}`, {
    limit: 5,
    windowMs: 10 * 60_000,
    blockMs: 15 * 60_000,
  });
  if (!limit.ok) {
    return fail(`尝试次数过多，请 ${humanRetry(limit.retryAfterMs)}后再试`);
  }

  const member = await findMemberByEmail(email);
  if (!member || !(await verifyPassword(password, member.passwordHash))) {
    return fail("邮箱或密码不正确");
  }

  resetAttempts(`signin:${email}`);
  await setSessionCookie(member.id);
  redirect("/internal");
}

export async function signUpAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "");
  const inviteCode = String(formData.get("code") ?? "").trim().toUpperCase();
  const allowBootstrap = (await countMembers()) === 0;

  // Invite codes are the only gate, so throttle redemption attempts too.
  const limit = hit(`signup:${email || "anon"}`, {
    limit: 6,
    windowMs: 60 * 60_000,
    blockMs: 60 * 60_000,
  });
  if (!limit.ok) {
    return fail(`尝试次数过多，请 ${humanRetry(limit.retryAfterMs)}后再试`);
  }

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

  // Straight into the guided profile setup; the dashboard waits behind it.
  redirect("/internal/setup");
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
  "gist.github.com",
  "linkedin.com",
  "www.linkedin.com",
  "x.com",
  "twitter.com",
  "scholar.google.com",
  "google.com",
  "zhihu.com",
  "www.zhihu.com",
  "orcid.org",
  "medium.com",
  "substack.com",
  "arxiv.org",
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

/** Education rows arrive as parallel arrays: edu_school[], edu_degree[], … */
function parseEducation(formData: FormData): Education[] {
  const schools = formData.getAll("edu_school");
  const degrees = formData.getAll("edu_degree");
  const fields = formData.getAll("edu_field");
  const froms = formData.getAll("edu_from");
  const tos = formData.getAll("edu_to");
  return schools
    .map((school, index) => ({
      school: String(school ?? "").trim(),
      degree: String(degrees[index] ?? "").trim() || undefined,
      field: String(fields[index] ?? "").trim() || undefined,
      from: String(froms[index] ?? "").trim() || undefined,
      to: String(tos[index] ?? "").trim() || undefined,
    }))
    .filter((row) => row.school)
    .slice(0, 4);
}

/** Timeline rows arrive the same way: tl_year[], tl_title[], … */
function parseTimeline(formData: FormData) {
  const years = formData.getAll("tl_year");
  const titles = formData.getAll("tl_title");
  const orgs = formData.getAll("tl_org");
  const notes = formData.getAll("tl_note");
  return years
    .map((year, index) => ({
      year: String(year ?? "").trim(),
      title: String(titles[index] ?? "").trim(),
      org: String(orgs[index] ?? "").trim() || undefined,
      note: String(notes[index] ?? "").trim() || undefined,
    }))
    .filter((row) => row.year && row.title)
    .slice(0, 8);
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

  const cityInput = String(formData.get("city") ?? "").trim();
  const countryInput = String(formData.get("country") ?? "").trim();
  // Known cities carry their country and coordinates so the directory can
  // group by place and the globe can plot them without a manual lookup.
  const resolved = resolveCity(cityInput, countryInput);
  const finalLat = lat !== undefined ? lat : resolved.lat;
  const finalLng = lng !== undefined ? lng : resolved.lng;

  try {
    await updateProfile(member.id, {
      name: String(formData.get("name") ?? ""),
      cohort: String(formData.get("cohort") ?? ""),
      program: String(formData.get("program") ?? ""),
      city: resolved.city,
      country: resolved.country,
      now: String(formData.get("now") ?? ""),
      bio: String(formData.get("bio") ?? ""),
      visible: formData.get("visible") === "on",
      contact:
        (formData.get("contact") as Profile["contact"] | null) ?? undefined,
      lat: finalLat,
      lng: finalLng,
      headline: String(formData.get("headline") ?? ""),
      interests: parseTags(String(formData.get("interests") ?? "")),
      skills: parseTags(String(formData.get("skills") ?? "")),
      helpWith: parseTags(String(formData.get("helpWith") ?? "")),
      lookingFor: parseTags(String(formData.get("lookingFor") ?? "")),
      education: parseEducation(formData),
      timeline: parseTimeline(formData),
      links: safeLinks(formData.getAll("links")),
      ...(formData.get("completeSetup") === "1"
        ? { onboardedAt: new Date().toISOString() }
        : {}),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "保存失败");
  }

  revalidatePath("/internal", "layout");
  revalidatePath("/internal/me");
  revalidatePath("/internal/members");
  revalidatePath("/internal/setup");

  // Finish button on the guided setup: land on the profile that was just built.
  if (formData.get("completeSetup") === "1") {
    redirect(`/internal/members/${member.id}?new=1`);
  }
  return { ok: true, message: "已保存" };
}

export async function uploadAvatarAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) return fail("没有选择图片");
  try {
    await saveAvatar(member.id, file);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "上传失败");
  }
  revalidatePath("/internal", "layout");
  revalidatePath("/internal/me");
  return { ok: true, message: "头像已更新" };
}

export async function changePasswordAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (next !== confirm) return fail("两次输入的新密码不一致");

  const limit = hit(`password:${member.id}`, {
    limit: 5,
    windowMs: 30 * 60_000,
    blockMs: 30 * 60_000,
  });
  if (!limit.ok) {
    return fail(`尝试次数过多，请 ${humanRetry(limit.retryAfterMs)}后再试`);
  }

  try {
    await changePassword(member.id, current, next);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "修改失败");
  }
  resetAttempts(`password:${member.id}`);
  return { ok: true, message: "密码已更新" };
}

/** Marks the guided setup finished without touching other fields. */
export async function finishSetupAction() {
  const member = await currentMember();
  if (!member) return;
  await updateProfile(member.id, { onboardedAt: new Date().toISOString() });
  revalidatePath("/internal");
  revalidatePath("/internal/setup");
  redirect("/internal/me?done=1");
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

  if ((await postsToday(member.id)) >= dailyPostLimit) {
    return fail(`今天已经发了 ${dailyPostLimit} 条，明天再来`);
  }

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
  revalidatePath("/internal");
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
/* Asks                                                                */
/* ------------------------------------------------------------------ */

export async function askAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  try {
    await createAsk({
      fromId: member.id,
      toId: String(formData.get("toId") ?? ""),
      topic: String(formData.get("topic") ?? ""),
      message: String(formData.get("message") ?? ""),
      helpWith: String(formData.get("helpWith") ?? "") || undefined,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "发送失败");
  }

  revalidatePath("/internal/asks");
  revalidatePath("/internal");
  return { ok: true, message: "已发出，对方会在收件箱里看到" };
}

export async function askStatusAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as Ask["status"];
  if (!id || !["accepted", "declined", "closed"].includes(status)) return;
  try {
    await setAskStatus(id, member.id, status);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/asks");
  revalidatePath("/internal");
}

export async function askReplyAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");
  try {
    await replyAsk(
      String(formData.get("id") ?? ""),
      member.id,
      String(formData.get("body") ?? "")
    );
  } catch (error) {
    return fail(error instanceof Error ? error.message : "发送失败");
  }
  revalidatePath("/internal/asks");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Experiences                                                         */
/* ------------------------------------------------------------------ */

export async function experienceAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");

  const kind = String(formData.get("kind") ?? "其他") as Experience["kind"];
  try {
    const created = await createExperience({
      authorId: member.id,
      kind,
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      school: String(formData.get("school") ?? "") || undefined,
      company: String(formData.get("company") ?? "") || undefined,
      year: String(formData.get("year") ?? "") || undefined,
      result: String(formData.get("result") ?? "") || undefined,
      tags: parseTags(String(formData.get("tags") ?? ""), 8),
    });
    revalidatePath("/internal/experiences");
    revalidatePath("/internal");
    redirect(`/internal/experiences/${created.id}?new=1`);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    return fail(error instanceof Error ? error.message : "保存失败");
  }
}

export async function updateExperienceAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member) return fail("请先登录");
  const id = String(formData.get("id") ?? "");
  try {
    await updateExperience(id, member.id, {
      title: String(formData.get("title") ?? ""),
      body: String(formData.get("body") ?? ""),
      result: String(formData.get("result") ?? ""),
      year: String(formData.get("year") ?? ""),
      tags: parseTags(String(formData.get("tags") ?? ""), 8),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "保存失败");
  }
  revalidatePath(`/internal/experiences/${id}`);
  revalidatePath("/internal/experiences");
  return { ok: true, message: "已更新" };
}

export async function verifyExperienceAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await verifyExperience(id, member.id);
  } catch {
    // Ignore.
  }
  revalidatePath(`/internal/experiences/${id}`);
  revalidatePath("/internal/experiences");
}

export async function archiveExperienceAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await archiveExperience(id, member.id);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/experiences");
}

/* ------------------------------------------------------------------ */
/* Admin: invites                                                      */
/* ------------------------------------------------------------------ */

export async function createInviteAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return fail("只有管理员可以生成邀请");
  }

  const note = String(formData.get("note") ?? "");
  const seats = Number(formData.get("seats") ?? 1);
  const days = Number(formData.get("days") ?? 7) || undefined;

  try {
    await createInvite({ note, seats, days, actorId: admin.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "生成失败");
  }

  revalidatePath("/internal/invites");
  return { ok: true, message: "邀请已生成" };
}

export async function revokeInviteAction(formData: FormData) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return;
  }
  const code = String(formData.get("code") ?? "");
  await revokeInvite(code, admin.id);
  revalidatePath("/internal/invites");
}

export async function promoteAction(formData: FormData) {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return;

  const id = String(formData.get("id") ?? "");
  const role = String(formData.get("role") ?? "member") === "admin" ? "admin" : "member";
  if (id === admin.id && role === "member") return; // never demote yourself
  await setRole(id, role, admin.id);
  revalidatePath("/internal/members");
  revalidatePath("/internal/people");
}

export async function resetPasswordAction(formData: FormData) {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const temporary = await adminResetPassword(id, admin.id);
  // No email service: the admin reads it off the redirect and hands it over.
  redirect(`/internal/people?temp=${encodeURIComponent(temporary)}&for=${id}`);
}

export async function removeMemberAction(formData: FormData) {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await removeMember(id, admin.id);
  } catch {
    // Ignore.
  }
  revalidatePath("/internal/people");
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
  revalidatePath("/internal");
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
      endsAt: String(formData.get("endsAt") ?? "") || undefined,
      place: String(formData.get("place") ?? ""),
      link: String(formData.get("link") ?? ""),
      capacity: capacityRaw ? Number(capacityRaw) : undefined,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "创建失败");
  }

  revalidatePath("/internal/events");
  revalidatePath("/internal");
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
  revalidatePath("/internal");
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
  revalidatePath("/internal");
}

/* ------------------------------------------------------------------ */
/* Handover: export, import, backup                                    */
/* ------------------------------------------------------------------ */

export async function exportAction(): Promise<{ json: string; text: string } | null> {
  const member = await currentMember();
  if (!member || member.role !== "admin") return null;
  await recordAudit({ actorId: member.id, action: "data.export" });
  return exportBundle();
}

export async function backupAction(
  _prev: FormState,
  _formData: FormData
): Promise<FormState> {
  void _prev;
  void _formData;
  const member = await currentMember();
  if (!member || member.role !== "admin") return fail("只有管理员可以备份");
  const name = await makeSnapshotNow("members.json");
  revalidatePath("/internal/handover");
  return name
    ? { ok: true, message: `已生成备份 ${name}` }
    : fail("备份失败，请检查磁盘权限");
}

export async function importAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const member = await currentMember();
  if (!member || member.role !== "admin") return fail("只有管理员可以导入");

  const file = formData.get("file");
  let raw: string;
  if (file instanceof File && file.size > 0) {
    raw = await file.text();
  } else {
    raw = String(formData.get("json") ?? "");
  }
  if (!raw.trim()) return fail("请上传文件或粘贴 JSON");

  try {
    const counts = await importDatabase(raw);
    await recordAudit({
      actorId: member.id,
      action: "data.import",
      detail: JSON.stringify(counts),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "导入失败");
  }

  revalidatePath("/internal", "layout");
  return { ok: true, message: "导入完成，请刷新页面确认" };
}

export async function restoreSnapshotAction(formData: FormData) {
  const member = await currentMember();
  if (!member || member.role !== "admin") return;
  const entry = String(formData.get("entry") ?? "");
  if (!entry) return;
  try {
    const { readSnapshot } = await import("./db");
    const raw = await readSnapshot(entry);
    await importDatabase(raw);
    await recordAudit({
      actorId: member.id,
      action: "data.restore",
      detail: entry,
    });
  } catch {
    // The page re-render will show the unchanged state.
  }
  revalidatePath("/internal", "layout");
}

export async function refreshSnapshots(): Promise<
  { file: string; size: number; at: string }[]
> {
  return listSnapshots("members.json");
}
