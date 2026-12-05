"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { postAction, type FormState } from "@/lib/members/actions";
import { topics } from "@/lib/members/topics";

const initial: FormState = {};

type Topic = (typeof topics)[number];

/**
 * Compose box for the feed. Ctrl/Cmd+Enter submits, mirroring chat apps, and
 * the textarea grows with the content so long posts stay readable.
 */
export default function Composer({ compact = false }: { compact?: boolean }) {
  const [state, formAction, pending] = useActionState(postAction, initial);
  const [topic, setTopic] = useState<Topic["slug"] | "">("research");
  const [body, setBody] = useState("");
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Clear the box once the server confirms the post, keeping the topic.
  // Handled during render rather than in an effect: React re-renders the form
  // with the new action state, and the textarea empties on that same pass.
  const [clearedFor, setClearedFor] = useState<FormState | null>(null);
  if (state.ok && clearedFor !== state) {
    setClearedFor(state);
    if (body !== "") setBody("");
  }
  if (!state.ok && clearedFor !== null) {
    setClearedFor(null);
  }

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [body]);

  return (
    <form ref={formRef} action={formAction} className="border-t border-ink pt-5">
      <label htmlFor="body" className="wb-eyebrow">
        {compact ? "写一条" : "发一条新鲜事"}
      </label>
      <textarea
        ref={areaRef}
        id="body"
        name="body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            formRef.current?.requestSubmit();
          }
        }}
        rows={3}
        maxLength={2000}
        placeholder="今天读到了什么、在做什么、需要谁帮忙。"
        className="mt-2 w-full resize-none border-0 border-b border-rule-strong bg-transparent py-2 text-[15px] leading-[1.85] text-ink placeholder:text-ink-3 focus:border-ink focus:outline-none"
      />

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {topics.map((item) => (
            <label
              key={item.slug}
              className="inline-flex cursor-pointer items-baseline gap-1.5"
            >
              <input
                type="radio"
                name="topic"
                value={item.slug}
                checked={topic === item.slug}
                onChange={() => setTopic(item.slug)}
                className="sr-only"
              />
              <span
                className={`text-[12.5px] transition-colors ${
                  topic === item.slug ? "text-red" : "text-ink-3"
                }`}
              >
                {item.cn}
              </span>
              <span className="font-mono text-[9.5px] text-ink-3">
                {item.en}
              </span>
            </label>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          <span className="font-mono text-[10px] text-ink-3">
            {body.length}/2000
          </span>
          <button
            type="submit"
            disabled={pending || body.trim().length === 0}
            className="wb-btn wb-btn-solid wb-btn-sm disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "发布中…" : "发布"}
          </button>
        </div>
      </div>

      {state.error ? (
        <p role="alert" className="mt-3 text-[12.5px] text-red">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p role="status" className="mt-3 text-[12.5px] text-green">
          已发布
        </p>
      ) : null}
    </form>
  );
}
