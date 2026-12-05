"use client";

import { useActionState } from "react";
import { changePasswordAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

/**
 * Self-service password change. This is the piece that used to force a member to
 * ask an admin to edit the database by hand.
 */
export default function PasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, initial);

  return (
    <form action={formAction} className="mt-3 max-w-[380px]">
      <label className="wb-field">
        <span>当前密码</span>
        <input
          type="password"
          name="current"
          required
          autoComplete="current-password"
          className="wb-input"
        />
      </label>
      <label className="wb-field">
        <span>新密码（至少 8 位）</span>
        <input
          type="password"
          name="next"
          required
          minLength={8}
          autoComplete="new-password"
          className="wb-input"
        />
      </label>
      <label className="wb-field">
        <span>再输一次新密码</span>
        <input
          type="password"
          name="confirm"
          required
          minLength={8}
          autoComplete="new-password"
          className="wb-input"
        />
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

      <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm mt-2">
        {pending ? "保存中…" : "改密码"}
      </button>
    </form>
  );
}
