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
  createApplication,
  dismissApplication,
  findInvite,
  findMemberByEmail,
  findMemberById,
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
  askToExperienceDraft,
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
import { readSnapshot, makeSnapshotNow } from "./db";
import {
  clearSessionCookie,
  currentMember,
  requireAdmin,
  setSessionCookie,
} from "./session";
import { hit, reset as resetAttempts, humanRetry } from "./rate";
import { parseTags, isWhereabouts } from "./pure";
import { safeProfileLink } from "./urls";

export type FormState = { error?: string; ok?: boolean; message?: string };

const fail = (error: string): FormState => ({ error });

/**
 * Best-effort client IP for rate limiting.
 *
 * Behind Caddy we get X-Forwarded-For; the left-most entry is the original
 * client. Nothing security-critical depends on this being unforgeable — it is
 * one of two buckets, and the per-email bucket cannot be spoofed.
 */
async function clientIp(): Promise<string> {
  const { headers } = await import("next/headers");
  const store = await headers();

  // Prefer X-Real-IP: Caddy overwrites it with {remote_host}, so it cannot be
  // forged. The left-most X-Forwarded-For entry is client-supplied and Caddy
  // appends the real address on the right — trusting the left side let anyone
  // bypass the IP bucket by sending a random X-Forwarded-For on every request.
  const real = store.get("x-real-ip")?.trim();
  if (real) return real;

  const forwarded = store.get("x-forwarded-for") ?? "";
  const hops = forwarded
    .split(",")
    .map((hop) => hop.trim())
    .filter(Boolean);
  return hops.at(-1) ?? "local";
}

/* ------------------------------------------------------------------ */
/* Sign in / sign up / sign out                                        */
/* ------------------------------------------------------------------ */

export async function signInAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  // Two buckets: per email stops guessing a known account, per IP stops one
  // machine walking a list of emails. Email-only let an attacker try a random
  // address against every account; IP-only let a botnet spread the guesses.
  const byEmail = hit(`signin:${email}`, {
    limit: 5,
    windowMs: 10 * 60_000,
    blockMs: 15 * 60_000,
  });
  const byIp = hit(`signin-ip:${await clientIp()}`, {
    limit: 25,
    windowMs: 10 * 60_000,
    blockMs: 15 * 60_000,
  });
  if (!byEmail.ok || !byIp.ok) {
    const wait = Math.max(
      byEmail.ok ? 0 : byEmail.retryAfterMs,
      byIp.ok ? 0 : byIp.retryAfterMs
    );
    return fail(`尝试次数过多，请 ${humanRetry(wait)}后再试`);
  }

  const member = await findMemberByEmail(email);
  if (!member || !(await verifyPassword(password, member.passwordHash))) {
    return fail("邮箱或密码不正确");
  }

  resetAttempts(`signin:${email}`);
  await setSessionCookie(member);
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

  // Invite codes are the only gate, so throttle redemption attempts per address
  // AND per client: an attacker cycling random emails could otherwise brute
  // force invite codes indefinitely without ever hitting an email bucket.
  const byEmail = hit(`signup:${email || "anon"}`, {
    limit: 6,
    windowMs: 60 * 60_000,
    blockMs: 60 * 60_000,
  });
  const byIp = hit(`signup-ip:${await clientIp()}`, {
    limit: 12,
    windowMs: 60 * 60_000,
    blockMs: 60 * 60_000,
  });
  if (!byEmail.ok || !byIp.ok) {
    const wait = Math.max(
      byEmail.ok ? 0 : byEmail.retryAfterMs,
      byIp.ok ? 0 : byIp.retryAfterMs
    );
    return fail(`尝试次数过多，请 ${humanRetry(wait)}后再试`);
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
    await setSessionCookie(member);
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

/** Profile links: scheme-checked, no IP/localhost hosts, no shorteners. */
function safeLinks(raw: FormDataEntryValue[]): Profile["links"] {
  return raw
    .map((value) => String(value).trim())
    .filter(Boolean)
    .slice(0, 4)
    .flatMap((value) => {
      const link = safeProfileLink(value);
      return link ? [link] : [];
    });
}

/** Validates the fixed whereabouts bucket, ignoring anything else. */
function parseWhereabouts(raw: FormDataEntryValue | null): Profile["whereabouts"] {
  const value = String(raw ?? "").trim();
  return isWhereabouts(value) ? value : undefined;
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
  // No city at all means "off the map": pass null so the store clears any
  // coordinates that were set earlier. `undefined` would leave them behind and
  // the member could never opt out of the globe.
  const wantsMap = Boolean(resolved.city);
  const finalLat = lat !== undefined ? lat : wantsMap ? resolved.lat : null;
  const finalLng = lng !== undefined ? lng : wantsMap ? resolved.lng : null;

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
      whereabouts: parseWhereabouts(formData.get("whereabouts")),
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

  // changePassword bumps sessionVersion, which invalidates every existing
  // cookie — including this browser's. Re-issue one from the fresh row so the
  // person who just changed their password is not logged out by their own edit.
  const updated = await findMemberById(member.id);
  if (updated) await setSessionCookie(updated);

  resetAttempts(`password:${member.id}`);
  return { ok: true, message: "密码已更新，其他设备上的登录已失效" };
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
/* Public join form                                                    */
/* ------------------------------------------------------------------ */

/**
 * Saves an inbound application.
 *
 * Rate-limited per IP and gated by a honeypot field, because this is the one
 * server action reachable without an account.
 */
export async function joinAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  // Bots fill hidden fields; humans never see them.
  if (String(formData.get("website") ?? "").trim()) {
    return { ok: true, message: "已收到" };
  }
  if (formData.get("agree") !== "1") {
    return fail("请确认上面的说明");
  }

  const limit = hit(`join-ip:${await clientIp()}`, {
    limit: 3,
    windowMs: 6 * 60 * 60_000,
    blockMs: 6 * 60 * 60_000,
  });
  if (!limit.ok) {
    return fail(`提交次数过多，请 ${humanRetry(limit.retryAfterMs)}后再试`);
  }

  try {
    await createApplication({
      name: String(formData.get("name") ?? ""),
      contact: String(formData.get("contact") ?? ""),
      github: String(formData.get("github") ?? ""),
      direction: String(formData.get("direction") ?? ""),
      message: String(formData.get("message") ?? ""),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "提交失败");
  }

  revalidatePath("/internal/applications");
  return { ok: true, message: "收到了。管理员会在这几天联系你。" };
}

export async function dismissApplicationAction(formData: FormData) {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await dismissApplication(id, admin.id);
  } catch {
    // The re-render shows the truth.
  }
  revalidatePath("/internal/applications");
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

/**
 * Seeds the experience composer from an answered ask.
 *
 * Redirects to the experience list with the draft in the URL, so the author can
 * edit it before anything is published. One-to-one answers that only ever reach
 * one junior are the main leak in a knowledge base.
 */
export async function askToExperienceAction(formData: FormData) {
  const member = await currentMember();
  if (!member) return;
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  let draft: { title: string; body: string };
  try {
    draft = await askToExperienceDraft(id, member.id);
  } catch {
    // Nothing to draft yet (no replies). Stay put and refresh the thread.
    revalidatePath("/internal/asks");
    return;
  }
  const params = new URLSearchParams({
    draftTitle: draft.title.slice(0, 120),
    draftBody: draft.body.slice(0, 4000),
  });
  // redirect() must sit OUTSIDE the try: it works by throwing, so a catch
  // block would swallow the navigation and the click would do nothing.
  redirect(`/internal/experiences?${params.toString()}`);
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
  const applicationId = String(formData.get("applicationId") ?? "") || undefined;

  try {
    await createInvite({ note, seats, days, actorId: admin.id, applicationId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "生成失败");
  }

  revalidatePath("/internal/invites");
  return { ok: true, message: "邀请已生成" };
}

/**
 * Plain form-action variant of createInviteAction.
 *
 * The applications page issues an invite from a row and only needs the side
 * effect, not an error message back in state, so it uses this instead of
 * wiring `useActionState` into every row.
 */
export async function createInviteForApplicationAction(
  _prev: InviteState,
  formData: FormData
): Promise<InviteState> {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return { error: "只有管理员可以生成邀请" };
  const applicationId = String(formData.get("applicationId") ?? "") || undefined;
  try {
    const invite = await createInvite({
      note: String(formData.get("note") ?? ""),
      seats: Number(formData.get("seats") ?? 1),
      days: Number(formData.get("days") ?? 14),
      actorId: admin.id,
      applicationId,
    });
    revalidatePath("/internal/applications");
    revalidatePath("/internal/invites");
    // Return the code so the row can show it: otherwise the admin has to go to
    // /internal/invites and guess which of several new codes is the right one.
    return { ok: true, code: invite.code };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "生成失败" };
  }
}

export type InviteState = { ok?: boolean; error?: string; code?: string };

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

/**
 * Admin password reset.
 *
 * Returns the temporary password to the caller so /internal/people can show it
 * once. It deliberately does NOT go into a redirect URL: query strings land in
 * the reverse proxy's access log, browser history, and shared screenshots.
 */
export async function resetPasswordAction(
  _prev: ResetState,
  formData: FormData
): Promise<ResetState> {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return { error: "只有管理员可以重置密码" };
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "缺少成员" };
  if (id === admin.id) return { error: "请用「账号安全」改自己的密码" };

  try {
    const temporary = await adminResetPassword(id, admin.id);
    revalidatePath("/internal/people");
    return { ok: true, temporary, forId: id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "重置失败" };
  }
}

export type ResetState = {
  ok?: boolean;
  error?: string;
  temporary?: string;
  forId?: string;
};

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

/**
 * Restores one of the automatic snapshots.
 *
 * v0 exported this with no auth check and nothing calling it — an
 * unauthenticated request could enumerate backups and overwrite live data.
 */
export async function restoreSnapshotAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const admin = await currentMember();
  if (!admin || admin.role !== "admin") return fail("只有管理员可以恢复备份");
  const entry = String(formData.get("entry") ?? "");
  if (!entry) return fail("请选择一个备份");

  try {
    const raw = await readSnapshot(entry);
    const result = await importDatabase(raw);
    await recordAudit({
      actorId: admin.id,
      action: "data.restore",
      target: entry,
      detail: JSON.stringify(result.counts),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "恢复失败");
  }

  revalidatePath("/internal", "layout");
  return { ok: true, message: `已从 ${entry} 恢复` };
}
