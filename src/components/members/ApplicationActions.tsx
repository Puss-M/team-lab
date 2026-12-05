"use client";

import { useActionState } from "react";
import type { InviteState } from "@/lib/members/actions";

/**
 * Dismiss / answer buttons for one application.
 *
 * The confirm prompt has to run in a Client Component: a Server Component
 * cannot pass `onSubmit` to a `<form>`.
 */
export default function ApplicationActions({
  id,
  name,
  issueAction,
  dismissAction,
}: {
  id: string;
  name: string;
  issueAction: (
    prev: InviteState,
    formData: FormData
  ) => Promise<InviteState>;
  dismissAction: (formData: FormData) => void | Promise<void>;
}) {
  const [issued, issueFormAction, pending] = useActionState(issueAction, {});

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-2">
      <form action={issueFormAction}>
        <input type="hidden" name="applicationId" value={id} />
        <input type="hidden" name="note" value={name} />
        <input type="hidden" name="seats" value="1" />
        <input type="hidden" name="days" value="14" />
        <button
          type="submit"
          disabled={pending}
          className="wb-btn wb-btn-solid wb-btn-sm"
        >
          {pending ? "生成中…" : "发一个邀请码"}
        </button>
      </form>

      <form
        action={dismissAction}
        onSubmit={(event) => {
          if (!window.confirm(`忽略「${name}」的申请？`)) {
            event.preventDefault();
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
          忽略
        </button>
      </form>
      </div>

      {issued.error ? (
        <p className="wb-error" role="alert">
          {issued.error}
        </p>
      ) : null}
      {issued.code ? (
        <div className="mt-2 border border-red bg-paper p-2.5">
          <p className="font-mono text-[9px] text-red">邀请码已生成，发给对方</p>
          <p className="mt-1 select-all font-mono text-[14px] text-ink">
            {issued.code}
          </p>
          <p className="wb-hint">
            有效期 14 天，1 个名额。去「邀请码」页可以出二维码。
          </p>
        </div>
      ) : null}
    </div>
  );
}
