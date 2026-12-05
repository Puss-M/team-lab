"use client";

import { useActionState } from "react";
import { joinAction, type FormState } from "@/lib/members/actions";
import { site } from "@/lib/site";

const initial: FormState = {};

const directions = [
  "想要邀请码",
  "想做项目合作",
  "想分享一次技术分享",
  "先认识一下",
];

/**
 * Public application form.
 *
 * v0 opened a `mailto:` link. In a phone's in-app WeChat browser that often
 * does nothing at all, so the most likely applicant silently lost their
 * message. The message is now saved server-side and lands in the admins'
 * in-tray, where they can answer with an invite code in one click.
 *
 * The email link stays as a fallback for anyone who prefers it.
 */
export default function JoinForm() {
  const [state, formAction, pending] = useActionState(joinAction, initial);

  if (state.ok) {
    return (
      <div className="mt-7 border-l-2 border-red pl-4">
        <p className="text-[15px] leading-[1.9] text-ink">{state.message}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-3">
          如果几天内没有回复，也可以直接写信到{" "}
          <a href={`mailto:${site.email}`} className="link-red">
            {site.email}
          </a>
          。
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-7 space-y-6">
      <div className="field">
        <label htmlFor="name">
          姓名 <span className="text-red">*</span>
        </label>
        <input
          id="name"
          name="name"
          required
          autoComplete="name"
          placeholder="怎么称呼你"
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="contact">
            邮箱或微信 <span className="text-red">*</span>
          </label>
          <input
            id="contact"
            name="contact"
            required
            autoComplete="email"
            placeholder="用来回复你"
          />
        </div>
        <div className="field">
          <label htmlFor="github">GitHub</label>
          <input
            id="github"
            name="github"
            autoComplete="off"
            spellCheck={false}
            placeholder="可选"
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="direction">你来找我们是为了</label>
        <select id="direction" name="direction" defaultValue="想要邀请码">
          {directions.map((direction) => (
            <option key={direction} value={direction}>
              {direction}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="message">
          你最近在做的东西，或想说的事 <span className="text-red">*</span>
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          minLength={10}
          placeholder="几行字就够。做过的小项目、读过的书、想复现的论文，都算。"
        />
      </div>

      {/* Honeypot: visually hidden and skipped by keyboard, but bots fill it. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
        <label htmlFor="website">网站</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex items-start gap-3 text-[13px] leading-relaxed text-ink-2">
        <input
          type="checkbox"
          name="agree"
          value="1"
          required
          className="mt-1 h-4 w-4 accent-[var(--red)]"
        />
        <span>
          我理解这里是邀请制，提交不等于加入；管理员会先看我在做什么。
        </span>
      </label>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <button type="submit" disabled={pending} className="btn btn-solid">
          {pending ? "提交中…" : "提交"}
        </button>
        <p className="text-[12px] leading-relaxed text-ink-3">
          提交后会直接进管理员的收件箱。也可以写信到{" "}
          <a href={`mailto:${site.email}`} className="link-red">
            {site.email}
          </a>
          。
        </p>
      </div>

      {state.error ? (
        <p role="alert" className="border-l-2 border-red pl-3 text-[12.5px] leading-relaxed text-red">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
