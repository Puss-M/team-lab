"use client";

import { useActionState } from "react";
import { resourceAction, type FormState } from "@/lib/members/actions";

const initial: FormState = {};

const kinds = [
  { slug: "server", cn: "服务器" },
  { slug: "repo", cn: "代码仓库" },
  { slug: "drive", cn: "网盘" },
  { slug: "data", cn: "数据集" },
  { slug: "doc", cn: "文档" },
  { slug: "other", cn: "其他" },
];

export default function ResourceForm() {
  const [state, formAction, pending] = useActionState(resourceAction, initial);

  return (
    <form action={formAction} className="border-t border-ink pt-5">
      <p className="wb-eyebrow">添加资源</p>

      <div className="wb-field mt-4">
        <label htmlFor="res-title">名称</label>
        <input
          id="res-title"
          name="title"
          required
          maxLength={80}
          placeholder="实验室 GPU 服务器"
        />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="res-url">链接</label>
        <input
          id="res-url"
          name="url"
          required
          placeholder="https://…"
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="res-kind">类型</label>
        <select id="res-kind" name="kind" defaultValue="server">
          {kinds.map((kind) => (
            <option key={kind.slug} value={kind.slug}>
              {kind.cn}
            </option>
          ))}
        </select>
      </div>

      <div className="wb-field mt-4">
        <label htmlFor="res-note">备注</label>
        <input
          id="res-note"
          name="note"
          maxLength={200}
          placeholder="怎么连、谁有权限"
        />
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button type="submit" disabled={pending} className="wb-btn wb-btn-solid wb-btn-sm">
          {pending ? "添加中…" : "添加"}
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
