"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import QRCode from "qrcode";
import {
  createInviteAction,
  revokeInviteAction,
  type FormState,
} from "@/lib/members/actions";

const initial: FormState = {};

type InviteView = {
  code: string;
  note?: string;
  seats: number;
  used: number;
  expiresAt?: string;
  createdAt: string;
  usedBy: string[];
  status: "open" | "full" | "expired" | "revoked";
};

const statusText: Record<InviteView["status"], string> = {
  open: "可用",
  full: "名额已满",
  expired: "已过期",
  revoked: "已撤销",
};

function QR({ value }: { value: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!canvas.current) return;
    QRCode.toCanvas(canvas.current, value, {
      width: 148,
      margin: 1,
      color: { dark: "#131510", light: "#f4f4ef" },
      errorCorrectionLevel: "M",
    }).catch(() => setFailed(true));
  }, [value]);

  if (failed) {
    return (
      <p className="font-mono text-[10px] leading-relaxed text-ink-3">
        二维码生成失败，请直接复制链接。
      </p>
    );
  }

  return <canvas ref={canvas} width={148} height={148} aria-label={`邀请二维码 ${value}`} />;
}

export default function InviteManager({ invites }: { invites: InviteView[] }) {
  const [state, formAction, pending] = useActionState(createInviteAction, initial);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  // The origin only exists in the browser; server render uses an empty string.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );

  const sorted = useMemo(() => invites, [invites]);

  async function copyLink(code: string) {
    const url = `${origin}/internal/signup?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(code);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8">
      <section className="lg:col-span-5">
        <h2 className="border-b border-rule pb-2.5 font-mono text-[10.5px] tracking-[0.02em] text-red">
          新建邀请
        </h2>

        <form action={formAction} className="mt-5 space-y-6">
          <div className="wb-field">
            <label htmlFor="note">备注</label>
            <input
              id="note"
              name="note"
              placeholder="2026 春季招新"
              autoComplete="off"
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="wb-field">
              <label htmlFor="seats">名额</label>
              <input
                id="seats"
                name="seats"
                type="number"
                min={1}
                max={200}
                defaultValue={5}
                required
              />
            </div>
            <div className="wb-field">
              <label htmlFor="days">有效天数</label>
              <input
                id="days"
                name="days"
                type="number"
                min={1}
                max={365}
                defaultValue={7}
                required
              />
            </div>
          </div>

          <button type="submit" disabled={pending} className="wb-btn wb-btn-solid">
            {pending ? "生成中…" : "生成邀请"}
          </button>

          {state.error ? (
            <p role="alert" className="text-[12.5px] text-red">
              {state.error}
            </p>
          ) : null}
          {state.ok ? (
            <p role="status" className="text-[12.5px] text-green">
              {state.message}
            </p>
          ) : null}
          <p className="text-[11.5px] leading-relaxed text-ink-3">
            已有的邀请可以在右侧展开二维码。名额用尽或过期后自动失效。
          </p>
        </form>
      </section>

      <section className="lg:col-span-7">
        <div className="flex items-baseline justify-between border-b border-rule pb-2.5">
          <h2 className="font-mono text-[10.5px] tracking-[0.02em] text-red">已有邀请</h2>
          <span className="wb-eyebrow">{sorted.length} 个</span>
        </div>

        {sorted.length === 0 ? (
          <p className="py-6 text-[13px] text-ink-3">还没有生成过邀请。</p>
        ) : (
          <ul>
            {sorted.map((invite) => {
              const open = revealed === invite.code;
              const url = `${origin}/internal/signup?code=${encodeURIComponent(invite.code)}`;
              return (
                <li key={invite.code} className="border-b border-rule py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
                    <span className="font-mono text-[13px] tracking-[0.02em] text-ink">
                      {invite.code}
                    </span>
                    <span
                      className={`font-mono text-[10.5px] ${
                        invite.status === "open" ? "text-green" : "text-ink-3"
                      }`}
                    >
                      {statusText[invite.status]}
                    </span>
                  </div>

                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-3">
                    {[
                      invite.note,
                      `${invite.used}/${invite.seats} 个名额`,
                      invite.expiresAt
                        ? `至 ${new Date(invite.expiresAt).toLocaleDateString("zh-CN")}`
                        : "长期有效",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>

                  <div className="mt-3 flex flex-wrap items-baseline gap-4">
                    <button
                      type="button"
                      onClick={() => setRevealed(open ? null : invite.code)}
                      className="wb-eyebrow transition-colors hover:text-red"
                      aria-expanded={open}
                    >
                      {open ? "收起二维码" : "二维码与链接"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyLink(invite.code)}
                      className="wb-eyebrow transition-colors hover:text-red"
                    >
                      {copied === invite.code ? "已复制" : "复制链接"}
                    </button>
                    {invite.status === "open" ? (
                      <form action={revokeInviteAction}>
                        <input type="hidden" name="code" value={invite.code} />
                        <button
                          type="submit"
                          className="wb-eyebrow transition-colors hover:text-red"
                        >
                          撤销
                        </button>
                      </form>
                    ) : null}
                  </div>

                  {open ? (
                    <div className="mt-4 flex flex-wrap items-start gap-5 border-t border-rule pt-4">
                      {origin ? <QR value={url} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className="break-all font-mono text-[10.5px] leading-relaxed text-ink-2">
                          {url || `/internal/signup?code=${invite.code}`}
                        </p>
                        {invite.usedBy.length > 0 ? (
                          <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">
                            已使用：{invite.usedBy.join("、")}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
