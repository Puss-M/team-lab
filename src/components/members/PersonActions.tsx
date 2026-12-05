"use client";

import { useActionState } from "react";
import { resetPasswordAction, type ResetState } from "@/lib/members/actions";

const initial: ResetState = {};

/**
 * Row-level admin controls.
 *
 * Two things v0 got wrong:
 *  - The temporary password was put in a redirect URL, so it landed in the
 *    proxy's access log. It now comes back in the action result.
 *  - Reset / demote / delete were one-tap buttons. On a phone that is a
 *    misfire away from removing someone, so each asks for confirmation.
 */
export default function PersonActions({
  id,
  name,
  role,
  isSelf,
  promoteAction,
  removeAction,
}: {
  id: string;
  name: string;
  role: "admin" | "member";
  isSelf: boolean;
  promoteAction: (formData: FormData) => void | Promise<void>;
  removeAction: (formData: FormData) => void | Promise<void>;
}) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initial);

  return (
    <div>
      <div className="mt-2 flex flex-wrap gap-2">
        {!isSelf ? (
          <form
            action={formAction}
            className="inline"
            onSubmit={(event) => {
              if (
                !window.confirm(
                  `重置「${name}」的密码？会生成一个临时密码，对方现有的登录全部失效。`
                )
              ) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={id} />
            <button
              type="submit"
              disabled={pending}
              className="wb-btn wb-btn-quiet wb-btn-sm"
            >
              {pending ? "生成中…" : "重置密码"}
            </button>
          </form>
        ) : (
          <span className="wb-quiet">改自己的密码请去「账号安全」</span>
        )}

        {!isSelf ? (
          <form
            action={promoteAction}
            onSubmit={(event) => {
              const next = role === "admin" ? "取消管理员" : "设为管理员";
              if (!window.confirm(`确定要${next}「${name}」吗？`)) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="role" value={role === "admin" ? "member" : "admin"} />
            <button type="submit" className="wb-btn wb-btn-quiet wb-btn-sm">
              {role === "admin" ? "取消管理员" : "设为管理员"}
            </button>
          </form>
        ) : null}

        {!isSelf ? (
          <form
            action={removeAction}
            onSubmit={(event) => {
              if (
                !window.confirm(
                  `删除「${name}」的账号？这个人将无法登录，其历史动态会保留。此操作不可撤销。`
                )
              ) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={id} />
            <button type="submit" className="wb-btn wb-btn-red wb-btn-sm">
              删除账号
            </button>
          </form>
        ) : null}
      </div>

      {state.error ? (
        <p className="wb-error" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.ok && state.temporary ? (
        <div className="mt-2 border border-red bg-paper p-2.5">
          <p className="font-mono text-[9px] text-red">只显示这一次</p>
          <p className="mt-1 text-[12.5px] text-ink">
            {name} 的临时密码：
            <code className="ml-1 border border-rule bg-paper-2 px-1.5 py-0.5 font-mono text-[12.5px] text-ink">
              {state.temporary}
            </code>
          </p>
          <p className="wb-hint">
            当面交给对方，请他在「账号安全」里自己改掉。刷新页面就看不到了。
          </p>
        </div>
      ) : null}
    </div>
  );
}
