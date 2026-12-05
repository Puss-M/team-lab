"use client";

import { useActionState } from "react";
import { askAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

/**
 * "Ask this person for help" — the loop that turns a directory into a network.
 * Kept inline on the profile rather than a separate page: the moment someone
 * decides to write is while reading that profile.
 */
export default function AskForm({
  toId,
  name,
  helpWith,
}: {
  toId: string;
  name: string;
  helpWith: string[];
}) {
  const [state, formAction, pending] = useActionState(askAction, initial);

  if (state.ok) {
    return (
      <p className="wb-ok" role="status">
        已经发出去了，{name}会在收件箱里看到。你的求助记录在「我的求助」里。
      </p>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="toId" value={toId} />
      <div className="wb-field">
        <label htmlFor="ask-topic">想请教什么</label>
        <input
          id="ask-topic"
          name="topic"
          required
          maxLength={80}
          className="wb-input"
          placeholder="比如：想请你帮我看一下美研申请的材料清单"
        />
      </div>
      <div className="wb-field">
        <label htmlFor="ask-message">多说几句背景</label>
        <textarea
          id="ask-message"
          name="message"
          required
          minLength={10}
          maxLength={1200}
          rows={4}
          className="wb-textarea"
          placeholder="我现在大三，在准备 27 fall 的金工申请，已经列了一份清单。想请你帮忙看看有没有漏掉的关键项。"
        />
        <p className="wb-hint">
          对方收到的是站内提醒。写清楚你卡在哪一步，比“在吗”有用得多。
        </p>
      </div>
      {helpWith.length > 0 ? (
        <div className="wb-field">
          <label htmlFor="ask-helpwith">对应 TA 能帮的（可选）</label>
          <select id="ask-helpwith" name="helpWith" className="wb-select">
            <option value="">—</option>
            {helpWith.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {state.error ? (
        <p className="wb-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="wb-btn wb-btn-solid wb-btn-sm mt-1"
      >
        {pending ? "发送中…" : "发出求助"}
      </button>
    </form>
  );
}
