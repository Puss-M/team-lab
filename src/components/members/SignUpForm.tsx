"use client";

import { useActionState } from "react";
import { signUpAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

export default function SignUpForm({
  defaultCode = "",
  codeLocked = false,
  disabled = false,
  needsCode = true,
}: {
  defaultCode?: string;
  codeLocked?: boolean;
  disabled?: boolean;
  /** False for the very first account, which bootstraps the club. */
  needsCode?: boolean;
}) {
  const [state, formAction, pending] = useActionState(signUpAction, initial);

  return (
    <form action={formAction} className="mt-7 space-y-6">
      <div className="field">
        <label htmlFor="name">姓名</label>
        <input
          id="name"
          name="name"
          required
          autoComplete="name"
          placeholder="真实姓名，或你希望被称呼的名字"
        />
      </div>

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
        <label htmlFor="password">设置密码</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="至少 8 位"
        />
      </div>

      {needsCode ? (
        <div className="field">
          <label htmlFor="code">邀请码</label>
          <input
            id="code"
            name="code"
            defaultValue={defaultCode}
            readOnly={codeLocked}
            required={!codeLocked}
            autoComplete="off"
            spellCheck={false}
            placeholder="SWIFT-XXXXX-XXXXX"
            className="font-mono uppercase"
          />
        </div>
      ) : null}

      {state.error ? (
        <p
          role="alert"
          className="border-l-2 border-red pl-3 text-[12.5px] leading-relaxed text-ink-2"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || disabled}
        className="btn btn-solid w-full"
      >
        {pending ? "创建中…" : "创建账号"}
      </button>
    </form>
  );
}
