"use client";

import { useActionState } from "react";
import {
  askReplyAction,
  askStatusAction,
  askToExperienceAction,
  type FormState,
} from "@/lib/members/actions";
import type { AskView } from "@/lib/members/store";

const initial: FormState = {};

/**
 * Reply box and accept/decline controls for one ask.
 *
 * The recipient sees accept/decline only while the ask is open; once either
 * side replies the thread is a conversation and the controls collapse.
 */
export default function AskThread({
  ask,
  viewerId,
}: {
  ask: AskView;
  viewerId: string;
}) {
  const [state, formAction, pending] = useActionState(askReplyAction, initial);
  const isRecipient = ask.to.id === viewerId;
  const open = ask.status === "open" || ask.status === "accepted";

  if (!open) {
    return (
      <p className="wb-quiet mt-2">
        {ask.status === "declined"
          ? "这次没能安排上。可以过一段时间再问，或者找同方向的其他人。"
          : "这个求助已经关闭。"}
      </p>
    );
  }

  return (
    <div className="mt-2">
      {isRecipient && ask.status === "open" ? (
        <div className="flex flex-wrap gap-2">
          <form action={askStatusAction}>
            <input type="hidden" name="id" value={ask.id} />
            <input type="hidden" name="status" value="accepted" />
            <button type="submit" className="wb-btn wb-btn-solid wb-btn-sm">
              我可以帮忙
            </button>
          </form>
          <form action={askStatusAction}>
            <input type="hidden" name="id" value={ask.id} />
            <input type="hidden" name="status" value="declined" />
            <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
              这次不行
            </button>
          </form>
        </div>
      ) : null}

      <form action={formAction} className="mt-2">
        <input type="hidden" name="id" value={ask.id} />
        <div className="flex items-end gap-2">
          <textarea
            name="body"
            required
            rows={2}
            maxLength={2000}
            placeholder={isRecipient ? "回复对方…" : "补充说明…"}
            aria-label="回复内容"
            className="wb-textarea flex-1"
          />
          <button
            type="submit"
            disabled={pending}
            className="wb-btn wb-btn-sm shrink-0"
          >
            {pending ? "…" : "回复"}
          </button>
        </div>
        {state.error ? (
          <p className="wb-error" role="alert">
            {state.error}
          </p>
        ) : null}
      </form>

      {ask.status === "accepted" && ask.replies.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap items-baseline gap-4">
          <form action={askToExperienceAction}>
            <input type="hidden" name="id" value={ask.id} />
            <button type="submit" className="wb-quiet hover:text-red">
              把这次问答写成经验帖 →
            </button>
          </form>
          {isRecipient ? (
            <form action={askStatusAction}>
              <input type="hidden" name="id" value={ask.id} />
              <input type="hidden" name="status" value="closed" />
              <button type="submit" className="wb-quiet hover:text-red">
                聊完了，关闭
              </button>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
