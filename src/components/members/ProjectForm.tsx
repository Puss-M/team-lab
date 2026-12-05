"use client";

import { useActionState } from "react";
import { projectAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

export default function ProjectForm() {
  const [state, formAction, pending] = useActionState(projectAction, initial);

  return (
    <form action={formAction} className="border-t border-ink pt-5">
      <p className="wb-eyebrow">开一个项目</p>

      <div className="wb-field mt-4">
        <label htmlFor="proj-title">名称</label>
        <input
          id="proj-title"
          name="title"
          required
          maxLength={80}
          placeholder="订单簿特征提取"
        />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="proj-status">状态</label>
        <select id="proj-status" name="status" defaultValue="building">
          <option value="idea">想法</option>
          <option value="building">在做</option>
          <option value="paused">暂停</option>
          <option value="shipped">已上线</option>
        </select>
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="proj-summary">一句话说明</label>
        <textarea
          id="proj-summary"
          name="summary"
          rows={3}
          maxLength={500}
          placeholder="要解决什么、现在卡在哪、需要什么样的人。"
          className="resize-none"
        />
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm">
          {pending ? "创建中…" : "创建"}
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
