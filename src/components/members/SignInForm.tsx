"use client";

import { useActionState } from "react";
import { signInAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

export default function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, initial);

  return (
    <form action={formAction} className="mt-7 space-y-6">
      <div className="field">
        <label htmlFor="email">邮箱</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>

      <div className="field">
        <label htmlFor="password">密码</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="至少 8 位"
        />
      </div>

      {state.error ? (
        <p role="alert" className="border-l-2 border-red pl-3 text-[12.5px] text-ink-2">
          {state.error}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className="btn btn-solid w-full">
        {pending ? "登录中…" : "登录"}
      </button>
    </form>
  );
}
