"use client";

import { useActionState, useState } from "react";
import { updateExperienceAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

/**
 * In-place editor for an existing experience post.
 *
 * `updateExperienceAction` already existed server-side but nothing reached it,
 * so a typo in a published post could only be fixed by editing the JSON by hand.
 */
export default function ExperienceEditor({
  id,
  title,
  body,
  result,
  year,
  tags,
}: {
  id: string;
  title: string;
  body: string;
  result?: string;
  year: string;
  tags: string[];
}) {
  const [state, formAction, pending] = useActionState(updateExperienceAction, initial);

  return (
    <details className="wb-disclosure mt-4">
      <summary>编辑这篇</summary>
      <div className="wb-disclosure-body">
        <form action={formAction}>
          <input type="hidden" name="id" value={id} />
          <label className="wb-field">
            <span>标题</span>
            <input name="title" defaultValue={title} required className="wb-input" />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="wb-field">
              <span>年份</span>
              <input name="year" defaultValue={year} className="wb-input" />
            </label>
            <label className="wb-field sm:col-span-2">
              <span>结果</span>
              <input name="result" defaultValue={result ?? ""} className="wb-input" />
            </label>
          </div>
          <label className="wb-field">
            <span>正文</span>
            <textarea
              name="body"
              defaultValue={body}
              required
              minLength={40}
              rows={16}
              className="wb-textarea font-sans"
            />
          </label>
          <label className="wb-field">
            <span>标签</span>
            <input name="tags" defaultValue={tags.join("，")} className="wb-input" />
          </label>

          {state.error ? (
            <p className="wb-error" role="alert">
              {state.error}
            </p>
          ) : null}
          {state.ok ? (
            <p className="wb-ok" role="status">
              {state.message}
            </p>
          ) : null}

          <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm">
            {pending ? "保存中…" : "保存修改"}
          </button>
        </form>
      </div>
    </details>
  );
}
