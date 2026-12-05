"use client";

import { useActionState, useState } from "react";
import {
  backupAction,
  exportAction,
  importAction,
  restoreSnapshotAction,
  type FormState,
} from "@/lib/members/actions";

const initial: FormState = {};
const backupInitial: FormState = {};
const restoreInitial: FormState = {};

/**
 * Export / import / backup controls.
 *
 * The export runs in the browser so nothing large has to pass through a server
 * action, and it offers a plain-text dump as well as JSON: the text file is what
 * a future maintainer reads when the code no longer builds.
 */
export default function HandoverTools({
  snapshots,
}: {
  snapshots: { file: string; size: number; at: string }[];
}) {
  const [state, formAction, pending] = useActionState(importAction, initial);
  const [backupState, backupFormAction, backupPending] = useActionState(
    backupAction,
    backupInitial
  );
  const [restoreState, restoreFormAction, restorePending] = useActionState(
    restoreSnapshotAction,
    restoreInitial
  );
  const [busy, setBusy] = useState<"json" | "text" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function download(format: "json" | "text") {
    setBusy(format);
    setMessage(null);
    try {
      const bundle = await exportAction();
      if (!bundle) {
        setMessage("只有管理员可以导出");
        return;
      }
      const body = format === "json" ? bundle.json : bundle.text;
      const blob = new Blob([body], {
        type: format === "json" ? "application/json" : "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      link.href = url;
      link.download = `swift-backup-${stamp}.${format === "json" ? "json" : "txt"}`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage(`已下载 ${format.toUpperCase()} 备份`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => download("json")}
          disabled={busy !== null}
          className="wb-btn wb-btn-solid wb-btn-sm"
        >
          {busy === "json" ? "打包中…" : "下载完整备份（JSON）"}
        </button>
        <button
          type="button"
          onClick={() => download("text")}
          disabled={busy !== null}
          className="wb-btn wb-btn-sm"
        >
          {busy === "text" ? "打包中…" : "下载可读版（TXT）"}
        </button>
        <form action={backupFormAction}>
          <button
            type="submit"
            disabled={backupPending}
            className="wb-btn wb-btn-quiet wb-btn-sm"
          >
            {backupPending ? "保存中…" : "在服务器上存一份快照"}
          </button>
        </form>
      </div>
      {message ? (
        <p className="wb-ok" role="status">
          {message}
        </p>
      ) : null}
      {backupState.ok ? (
        <p className="wb-ok" role="status">
          {backupState.message}
        </p>
      ) : null}
      {backupState.error ? (
        <p className="wb-error" role="alert">
          {backupState.error}
        </p>
      ) : null}

      <div className="mt-5">
        <p className="wb-eyebrow">最近的服务器快照</p>
        {snapshots.length === 0 ? (
          <p className="wb-hint">
            还没有快照。改动档案、邀请、求助这类结构性数据时会自动存一份；
            最近几次全留，更早的每天只留一份。
          </p>
        ) : (
          <ul className="mt-1">
            {snapshots.slice(0, 8).map((snapshot) => (
              <li
                key={snapshot.file}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-rule py-1.5"
              >
                <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-ink-2">
                  {snapshot.file}
                </span>
                <span className="wb-quiet shrink-0">
                  {(snapshot.size / 1024).toFixed(0)} KB
                </span>
                <form
                  action={restoreFormAction}
                  className="shrink-0"
                  onSubmit={(event) => {
                    if (
                      !window.confirm(
                        `用 ${snapshot.file} 覆盖现在的全部数据？当前数据会先自动存一份快照。`
                      )
                    ) {
                      event.preventDefault();
                    }
                  }}
                >
                  <input type="hidden" name="entry" value={snapshot.file} />
                  <button
                    type="submit"
                    disabled={restorePending}
                    className="wb-btn wb-btn-quiet wb-btn-sm"
                  >
                    恢复
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {restoreState.error ? (
          <p className="wb-error" role="alert">
            {restoreState.error}
          </p>
        ) : null}
        {restoreState.ok ? (
          <p className="wb-ok" role="status">
            {restoreState.message}
          </p>
        ) : null}
      </div>

      <details className="wb-disclosure mt-5">
        <summary>从备份恢复（危险）</summary>
        <div className="wb-disclosure-body">
          <p className="text-[12px] leading-relaxed text-ink-2">
            上传一份之前导出的 JSON，会<strong className="text-red">整个替换</strong>现在的数据。
            恢复前系统会先自动存一份当前数据的快照，但如果恢复的是错的文件，那一次的改动就没了。
            只有管理员可以操作。
          </p>
          <form action={formAction} className="mt-3">
            <label className="wb-field">
              <span>备份文件</span>
              <input
                type="file"
                name="file"
                accept="application/json,.json"
                className="wb-input"
              />
            </label>
            <label className="wb-field">
              <span>或者直接粘贴 JSON</span>
              <textarea
                name="json"
                rows={4}
                placeholder='{"members": [...]}'
                className="wb-textarea font-mono text-[11px]"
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
            <button
              type="submit"
              disabled={pending}
              className="wb-btn wb-btn-red wb-btn-sm"
            >
              {pending ? "恢复中…" : "确认恢复"}
            </button>
          </form>
        </div>
      </details>
    </div>
  );
}
