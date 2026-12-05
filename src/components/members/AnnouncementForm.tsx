"use client";

import { useActionState } from "react";
import { announceAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

export default function AnnouncementForm() {
  const [state, formAction, pending] = useActionState(announceAction, initial);

  return (
    <form action={formAction} className="border-t border-ink pt-5">
      <p className="wb-eyebrow">发布公告（管理员）</p>

      <div className="wb-field mt-3">
        <label htmlFor="title" className="sr-only">
          标题
        </label>
        <input
          id="title"
          name="title"
          required
          maxLength={120}
          placeholder="标题，比如「每周三 19:00 组会」"
        />
      </div>

      <div className="wb-field mt-3">
        <label htmlFor="body" className="sr-only">
          内容
        </label>
        <textarea
          id="body"
          name="body"
          required
          rows={4}
          maxLength={4000}
          placeholder="写清楚时间、地点、需要准备什么。"
          className="resize-none"
        />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm">
          {pending ? "发布中…" : "发布公告"}
        </button>
        {state.error ? (
          <span role="alert" className="text-[12px] text-red">
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span role="status" className="text-[12px] text-green">
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
